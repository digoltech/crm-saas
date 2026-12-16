# 01 — System Flow

How the software actually works, end to end. Each section pairs a short explanation with a
diagram. Source files are named so any statement can be checked against the code.

**Contents**

1. [System architecture](#1-system-architecture)
2. [Request lifecycle and guard chain](#2-request-lifecycle-and-guard-chain)
3. [Multi-tenancy and data scoping](#3-multi-tenancy-and-data-scoping)
4. [Signup, onboarding and workspace bootstrap](#4-signup-onboarding-and-workspace-bootstrap)
5. [Lead lifecycle](#5-lead-lifecycle)
6. [Deal lifecycle](#6-deal-lifecycle)
7. [Inbound capture and lead intelligence pipeline](#7-inbound-capture-and-lead-intelligence-pipeline)
8. [Background runtime worker](#8-background-runtime-worker)
9. [Automation execution](#9-automation-execution)
10. [WhatsApp message flow](#10-whatsapp-message-flow)
11. [Email, campaign and sequence delivery with tracking](#11-email-campaign-and-sequence-delivery-with-tracking)

---

## 1. System architecture

Two deployables and one database. The Next.js frontend renders the UI and calls the Hono API
under `/api/v1`. The API owns all business logic, all tenant scoping and all outbound integration
calls. The same API process also runs a background **runtime worker** on a timer, which drains the
queues that make automation, campaigns and messaging work.

Identity is split: **Supabase** holds the user identity (password, email verification, MFA
factors, OAuth), while the backend issues its own access/refresh tokens and tracks server-side
sessions in `auth_sessions`, so a session can be revoked independently of Supabase.

Nothing in the frontend talks to the database or to any third party directly. Every integration
credential lives encrypted on the backend.

*Source: `backend/src/index.ts`, `backend/src/app/route.ts`, `backend/src/lib/config.ts`,
`frontend/src/lib/api.ts`.*

```mermaid
graph TB
    subgraph client["Browser"]
        UI["Next.js 16 App Router<br/>React 19 · Tailwind 4"]
        PUB["Public pages<br/>hosted forms · booking · invite accept"]
    end

    subgraph api["Backend — Bun + Hono"]
        MW["Middleware chain<br/>requestId · security · CORS · auth · tenant"]
        MOD["32 API modules<br/>/api/v1/*"]
        WORK["Runtime worker<br/>interval poll"]
        LIBS["Runtime libraries<br/>automation · sequences · whatsapp · email · flows"]
    end

    subgraph data["Data"]
        PG[("PostgreSQL<br/>Drizzle ORM · ~100 tables")]
        STORE["Supabase Storage<br/>documents · media"]
    end

    subgraph ext["External services"]
        SB["Supabase Auth<br/>identity · MFA · OAuth"]
        META["Meta WhatsApp<br/>Cloud API"]
        GM["Gmail OAuth"]
        MAIL["Resend / SMTP"]
        SOC["Social platforms"]
    end

    UI -->|"JSON over HTTPS<br/>Bearer token or cookie<br/>x-company-id · x-store-id"| MW
    PUB -->|"unauthenticated<br/>/api/v1/public/*"| MW
    MW --> MOD
    MOD --> LIBS
    WORK --> LIBS
    LIBS --> PG
    MOD --> PG
    MOD --> STORE
    MOD <-->|"verify token · MFA"| SB
    UI <-->|"sign in · verify email"| SB
    LIBS -->|"send messages · sync templates"| META
    META -->|"webhooks: inbound + status"| PUB
    LIBS -->|"send email"| GM
    LIBS -->|"send email"| MAIL
    MAIL -->|"delivery webhooks"| PUB
    LIBS <--> SOC
```

---

## 2. Request lifecycle and guard chain

Every authenticated API call passes through the same ordered chain. The important part is the
**four access layers** — they are separate checks, applied in this order, and a request must clear
all four that apply to its route:

| Layer | Middleware | Question it answers |
|---|---|---|
| 1. Identity | `requireAuth` | Is there a valid, non-revoked session for a real user? |
| 2. Tenant | `requireTenant` | Does this user have an active membership in the requested company, and is the requested branch valid? |
| 3. Module | `requireModuleAccess` / `requireAnyModuleAccess` | Does this member's custom role include the module this route belongs to? |
| 4. Role rank | `requireRole` | Is this member's company role at least the minimum this route demands? |

`requireAuth` also sets `isSuperAdmin` by looking the user up in `super_admins`; `requireSuperAdmin`
is a fifth, separate gate used only by platform routes.

Validation (`validateJson` / `validateQuery`, Zod) runs *after* the guards, so an unauthorised
caller never reaches schema parsing. Body-size limits and per-policy rate limits are applied on
sensitive routes.

*Source: `backend/src/app/route.ts`, `backend/src/middleware/auth.ts`,
`backend/src/middleware/common.ts`, `backend/src/middleware/security.ts`,
`backend/src/middleware/roles.ts`.*

```mermaid
flowchart TD
    REQ["Incoming request"] --> RID["requestId"]
    RID --> LOG["HTTP logger"]
    LOG --> IP["resolveClientIp"]
    IP --> SUM["requestSummary"]
    SUM --> SEC["security headers"]
    SEC --> CMP["compress"]
    CMP --> CORS{"CORS<br/>origin = FRONTEND_URL?"}
    CORS -->|no| X1["blocked"]
    CORS -->|yes| PUBQ{"public route?"}

    PUBQ -->|"yes — /api/v1/public/*,<br/>login, register, invite lookup"| RL
    PUBQ -->|no| AUTH{"requireAuth<br/>token valid?<br/>session active?"}

    AUTH -->|no| X2["401 Unauthorized"]
    AUTH -->|yes| SA["set user<br/>+ isSuperAdmin flag"]
    SA --> SAQ{"super-admin route?"}
    SAQ -->|"yes & not super admin"| X3["403 Forbidden"]
    SAQ -->|no| TEN{"requireTenant<br/>active membership for<br/>x-company-id?"}

    TEN -->|no| X4["403 + isolation<br/>violation recorded"]
    TEN -->|yes| BR{"branch<br/>x-store-id valid<br/>for company?"}
    BR -->|no| X4
    BR -->|yes| TCTX["set tenant context<br/>companyId · role<br/>storeId · customRoleModules"]

    TCTX --> MODQ{"requireModuleAccess<br/>role is owner/admin,<br/>or no custom role,<br/>or module in custom role?"}
    MODQ -->|no| X5["403 — module not allowed"]
    MODQ -->|yes| ROLEQ{"requireRole<br/>role rank >= minimum?<br/>owner 3 · admin 2 · member 1"}
    ROLEQ -->|no| X6["403 — needs higher role"]
    ROLEQ -->|yes| RL["rate limit<br/>+ body size limit"]

    RL -->|exceeded| X7["429 Too Many Requests"]
    RL --> VAL{"Zod validation"}
    VAL -->|invalid| X8["400 Bad Request"]
    VAL -->|valid| CTRL["Controller<br/>tenant-scoped queries"]
    CTRL --> RES["JSON response"]
```

---

## 3. Multi-tenancy and data scoping

A user is not "in" a company — a user **has memberships**. One account can hold memberships in
several companies at once, which is how partner users and consultants work.

Scoping happens on two axes:

- **Company** — chosen by the `x-company-id` header (or a `companyId` query param). If omitted,
  the oldest active membership is used. Every business table carries `company_id` and every query
  filters on it.
- **Branch / store** — chosen by `x-store-id`. Branches (`stores`) are physical or logical
  locations inside a company, created during onboarding as "Main Branch". A membership can be
  pinned to a branch.

Two safety behaviours are worth knowing:

- A request for a company the user has no active membership in does not just fail — it is recorded
  as a **tenant isolation violation** in the security audit log before the 403 is returned.
- Most records are **soft deleted** (`deleted_at`), which is why Leads, Deals, Contacts, Campaigns,
  Forms and Templates all expose `restore` and `permanent` delete operations.

*Source: `backend/src/middleware/auth.ts` (`requireTenant`),
`backend/src/lib/tenant-isolation.ts`, `backend/src/db/schema.ts`
(`companies`, `companyMemberships`, `stores`, `companyCustomRoles`, `securityAuditLogs`).*

```mermaid
graph TD
    U["auth user<br/>Supabase identity"] --> P["profiles<br/>name · phone"]
    U --> M1["company_memberships<br/>role · status · store_id · custom_role_id"]

    M1 --> C1["Company A"]
    M1 --> C2["Company B"]

    C1 --> PLAN["company_plans<br/>plan · status · seat limit · trial ends"]
    C1 --> SET["company_settings<br/>pipelines · lead sources · tags<br/>custom fields · notification rules<br/>integrations"]
    C1 --> ST["stores — branches<br/>Main Branch, …"]
    C1 --> CR["company_custom_roles<br/>name + allowed module keys"]
    C1 --> DATA["Business data<br/>leads · deals · customers · tasks<br/>meetings · campaigns · documents<br/>forms · conversations · automations"]

    CR -.->|"assigned to"| M1
    ST -.->|"pins"| M1

    REQ["API request"] --> H1["x-company-id<br/>→ which membership"]
    REQ --> H2["x-store-id<br/>→ which branch"]
    H1 --> GATE{"active membership?"}
    GATE -->|no| AUD["security_audit_logs<br/>tenant isolation violation"]
    GATE -->|yes| SCOPE["every query filtered by<br/>company_id AND deleted_at IS NULL"]
    H2 --> SCOPE
    SCOPE --> DATA
```

---

## 4. Signup, onboarding and workspace bootstrap

There are **three ways into a workspace**, and they produce different starting states.

**A. Self-serve signup → becomes an Owner.** Register, verify email, then complete onboarding.
Onboarding is the moment the workspace is created: in one transaction it writes the company, a
starter plan on a 14-day trial with a 5-seat limit, the first branch, default company settings,
and the user's `owner` membership. Onboarding can only run once per user — a second attempt is
rejected with a conflict.

**B. Invited by a company → becomes Admin or Member.** A teammate with `teams` module access sends
an invite; the recipient opens the token link, signs up or signs in, and `accept-invite` attaches
the membership with the role and custom role chosen by the inviter. No company is created.

**C. External / partner invite → becomes a Partner User.** A company invites an outside
organisation. On their first authenticated request, `ensurePartnerMembershipAssignmentsForUser`
finds their `partner_users` row, makes sure a custom role named **"Partner"** exists on that
company with the partner module subset, and attaches a `member` membership bound to that role.
This is lazy and idempotent — it runs on every request and self-heals if the role drifts.

After login the frontend decides where to land: onboarding if incomplete, the company picker if
the user holds more than one partner company, otherwise the dashboard.

*Source: `backend/src/modules/auth/controller.ts` (`register`, `onboarding`, `acceptInvite`,
`getCurrentUser`), `backend/src/lib/partner-role-access.ts`,
`frontend/src/lib/partner-access.ts` (`resolveAuthenticatedRouteFromMe`).*

```mermaid
sequenceDiagram
    autonumber
    actor V as Visitor
    participant FE as Next.js app
    participant SB as Supabase Auth
    participant API as Hono API
    participant DB as PostgreSQL

    rect rgb(238, 245, 255)
    note over V,DB: A — Self-serve signup becomes Owner
    V->>FE: /auth/register
    FE->>API: POST /auth/register
    API->>SB: create user
    SB-->>V: verification email
    V->>SB: verify
    V->>FE: /auth/login
    FE->>API: POST /auth/login
    API->>DB: create auth_session + refresh token
    API-->>FE: access token + refresh token
    FE->>API: GET /auth/me
    API-->>FE: needsOnboarding = true
    FE->>V: redirect /company-onboarding?step=1
    V->>FE: company, address, timezone, currency, branch
    FE->>API: POST /auth/onboarding
    API->>DB: profile + company + company_plans starter/trial/5 seats + stores Main Branch + company_settings + membership role=owner
    API-->>FE: workspace ready
    FE->>V: /dashboard
    end

    rect rgb(240, 250, 240)
    note over V,DB: B — Invited teammate becomes Admin or Member
    V->>FE: /auth/register?invite=TOKEN
    FE->>API: GET /auth/invite/:token
    API-->>FE: company name, role, email
    V->>SB: sign up or sign in
    FE->>API: POST /auth/accept-invite
    API->>DB: membership with invited role + custom role, invite -> accepted
    FE->>V: /dashboard
    end

    rect rgb(255, 247, 235)
    note over V,DB: C — External invite becomes Partner User
    V->>FE: /register?externalInvite=TOKEN
    FE->>API: GET /companies/external-invite/:token
    V->>SB: sign up or sign in
    FE->>API: any authenticated request
    API->>DB: ensurePartnerMembershipAssignmentsForUser
    API->>DB: ensure Partner custom role with partner modules
    API->>DB: membership role=member bound to Partner role
    FE->>V: /dashboard/company picker, then partner dashboard
    end
```

---

## 5. Lead lifecycle

A lead moves through five statuses. Conversion is the exit: a lead can be converted to a **deal**
(opportunity with a value) or to a **customer** (a contact record), and a customer or deal can be
converted back to a lead. Deletion is soft, so a deleted lead sits in a restorable state until it
is permanently removed.

Alongside status, every lead carries a **score** and a derived **priority**, maintained by the lead
intelligence engine (see §7). Score changes and inactivity are themselves automation triggers.

*Source: `lead_status` enum and `leads` table in `backend/src/db/schema.ts`,
`backend/src/modules/leads/controller.ts`, `backend/src/lib/lead-intelligence.ts`.*

```mermaid
stateDiagram-v2
    [*] --> New: created manually, CSV import,<br/>public form, WhatsApp, social,<br/>outreach reply, routing rule

    New --> Qualified: qualified by owner
    Qualified --> Proposal: proposal sent
    Proposal --> Won: closed won
    Proposal --> Lost: closed lost
    Qualified --> Lost
    New --> Lost: disqualified

    New --> Qualified
    Qualified --> New: re-opened
    Proposal --> Qualified: stepped back
    Lost --> New: revived

    Won --> ConvertedDeal: POST /leads/:id/convert
    Qualified --> ConvertedDeal
    Proposal --> ConvertedDeal

    state ConvertedDeal {
        [*] --> DealCreated
        DealCreated: deal + contact created,<br/>activity written to lead timeline
    }

    New --> SoftDeleted: DELETE /leads/:id
    Qualified --> SoftDeleted
    Lost --> SoftDeleted
    SoftDeleted --> New: POST /leads/:id/restore
    SoftDeleted --> [*]: DELETE /leads/:id/permanent

    note right of New
        Score and priority recalculated
        on every scoring event.
        Inactivity queues lead.inactive.
    end note
```

---

## 6. Deal lifecycle

A deal has two independent dimensions: a **status** (`open` / `won` / `lost`) and a **pipeline
stage**, where the stage list comes from the company's own pipeline configuration in
`company_settings`. Stage movement is what the pipeline board does; status is what the forecast
reads. Every change is appended to `deal_activities`, which is what the deal timeline renders.

Stage changes raise the `deal.stage` automation action and are visible to reporting and forecast
endpoints.

*Source: `deal_status` enum, `deals` and `deal_activities` tables in
`backend/src/db/schema.ts`, `backend/src/modules/deals/controller.ts`,
`backend/src/modules/settings/controller.ts` (pipelines).*

```mermaid
stateDiagram-v2
    [*] --> Open: created manually, or converted<br/>from a lead or a contact

    state Open {
        [*] --> Stage1
        Stage1: pipeline stage 1
        Stage1 --> Stage2: advance
        Stage2: pipeline stage 2
        Stage2 --> StageN: advance
        StageN: pipeline stage N
        StageN --> Stage2: move back
        Stage2 --> Stage1: move back
        note right of Stage1
            Stages are company-defined in
            company_settings.pipelines.
            Moved on the board or in bulk
            via POST /deals/bulk-update.
        end note
    }

    Open --> Won: marked won
    Open --> Lost: marked lost with reason
    Won --> Open: re-opened
    Lost --> Open: re-opened

    Open --> ConvertedLead: POST /deals/:id/convert-to-lead
    Open --> SoftDeleted: DELETE /deals/:id
    Lost --> SoftDeleted
    SoftDeleted --> Open: restored
    SoftDeleted --> [*]: permanently deleted

    Won --> [*]
```

---

## 7. Inbound capture and lead intelligence pipeline

This is the part of the system that turns traffic into prioritised, assigned, actioned work, and
it is the same pipeline no matter which channel the contact arrived from.

**Capture.** Five entry points create or touch a lead: a hosted public form submission, an inbound
WhatsApp message, a social conversation, an outreach email reply, and manual entry or CSV import.

**Score.** Each meaningful event writes a `lead_score_events` row. Scoring rules
(`lead_scoring_rules`) match on event type, channel and conditions, each carrying a weight and a
priority order. The seeded defaults are telling about intent weighting:

| Event | Weight |
|---|---|
| Meta lead created | +25 |
| WhatsApp inbound reply | +25 |
| Email reply | +20 |
| Website form submitted | +18 |
| Status changed to qualified | +15 |
| Meeting booked | +15 |
| High-intent tag added | +12 |
| Email clicked | +8 |
| Email opened | +4 |
| Status changed to lost | **−35** |

The resulting score is written to `lead_score_history` and collapsed into a priority band. Crossing
a band raises `lead.priority_changed`, and reaching the top band raises `lead.became_hot` — both
are automation triggers, which is how "notify me when a lead goes hot" is built.

**Route.** `lead_routing_rules` decide the owner. Every assignment is written to
`lead_assignment_audits`, so who got which lead and why is answerable after the fact.

**Act.** The assignment produces a notification, and `automation_trigger_events` is appended so the
runtime worker can enqueue any matching automation.

*Source: `backend/src/lib/lead-intelligence.ts`, `backend/src/modules/lead-intelligence/`,
`backend/src/modules/public-runtime/route.ts`, `backend/src/lib/notifications.ts`.*

```mermaid
flowchart TD
    subgraph capture["1 · Capture"]
        F["Hosted form<br/>POST /public/forms/:slug/submit"]
        W["WhatsApp inbound<br/>Meta webhook"]
        S["Social conversation<br/>POST /social/capture"]
        E["Outreach email reply<br/>POST /public/email/reply-webhook"]
        MN["Manual entry<br/>or CSV import"]
    end

    F --> LEAD
    W --> LEAD
    S --> LEAD
    E --> LEAD
    MN --> LEAD

    LEAD[("leads<br/>company-scoped record")]

    subgraph score["2 · Score"]
        EV["lead_score_events<br/>event type · channel · payload"]
        RULES["lead_scoring_rules<br/>match conditions → weight"]
        HIST["lead_score_history<br/>running score"]
        PRI{"priority band<br/>changed?"}
    end

    LEAD --> EV --> RULES --> HIST --> PRI

    PRI -->|"band crossed"| T1["trigger lead.priority_changed"]
    PRI -->|"top band"| T2["trigger lead.became_hot"]
    PRI -->|"no change"| ROUTE

    subgraph routing["3 · Route"]
        ROUTE["lead_routing_rules<br/>pick an owner"]
        AUD["lead_assignment_audits<br/>who, when, why"]
    end

    ROUTE --> AUD

    subgraph act["4 · Act"]
        NOTIF["notifications<br/>type = lead"]
        TRIG[("automation_trigger_events")]
        TASK["follow-up task<br/>via automation action"]
        SEQ["sequence enrollment"]
    end

    AUD --> NOTIF
    AUD --> TRIG
    T1 --> TRIG
    T2 --> TRIG
    TRIG --> WORKER["runtime worker<br/>see §8"]
    WORKER --> TASK
    WORKER --> SEQ

    IDLE["no activity for N days<br/>queueLeadInactiveTriggers"] --> TRIG
```

---

## 8. Background runtime worker

Anything that must happen *later* — a delayed automation step, a queued email, a WhatsApp send, a
scheduled campaign, a sequence step — is written to a table and drained by the runtime worker.
There is no external queue service; the worker is an interval inside the API process, enabled by
`RUNTIME_WORKER_ENABLED` and paced by `RUNTIME_POLL_INTERVAL_MS`.

Each tick runs the same ten jobs **in this fixed order**, guarded by a `workerBusy` flag so ticks
never overlap. The order matters: WhatsApp webhook events are ingested *before* the outbox is
drained, so a reply ingested this tick can influence what is sent in the same tick.

| # | Job | Does |
|---|---|---|
| 1 | `claimDueAutomationRuns` → `processAutomationRun` | Claims up to 10 due automation runs and executes their steps |
| 2 | `processQueuedEmailMessages` | Sends up to 25 queued emails |
| 3 | `processEmailCampaignQueue` | Expands and sends email campaign batches |
| 4 | `processQueuedWhatsappWebhookEvents` | Ingests inbound WhatsApp events; each ingested reply raises `whatsapp.replied` and a scoring event |
| 5 | `processQueuedWhatsappOutbox` | Sends queued WhatsApp messages to the Cloud API |
| 6 | `processCampaignQueue` | Sends due WhatsApp campaign contacts |
| 7 | `processScheduledCampaigns` | Moves scheduled WhatsApp campaigns into running |
| 8 | `processDueSequenceRuns` | Executes due sequence steps |
| 9 | `queueLeadInactiveTriggers` | Raises `lead.inactive` for stale leads |
| 10 | `expireConversationStates` | Expires timed-out conversation states / 24-hour WhatsApp sessions |

A failure inside the tick is caught and logged; the flag is always released, so one bad job cannot
wedge the worker.

*Source: `backend/src/lib/automation-runtime.ts` (`runtimeTick`, `startAutomationRuntimeWorker`),
`backend/src/index.ts`.*

```mermaid
flowchart TD
    START["API process starts<br/>backend/src/index.ts"] --> MIG["run migrations"]
    MIG --> SERVE["Bun.serve"]
    SERVE --> ENABLED{"RUNTIME_WORKER_ENABLED?"}
    ENABLED -->|no| IDLEOFF["worker off —<br/>queues accumulate"]
    ENABLED -->|yes| TIMER["setInterval<br/>RUNTIME_POLL_INTERVAL_MS"]

    TIMER --> TICK{"workerBusy?"}
    TICK -->|yes| SKIP["skip this tick"]
    SKIP --> TIMER
    TICK -->|no| LOCK["workerBusy = true"]

    LOCK --> J1["1 · claim due automation runs<br/>→ process each run"]
    J1 --> J2["2 · queued email messages"]
    J2 --> J3["3 · email campaign queue"]
    J3 --> J4["4 · WhatsApp webhook events<br/>→ whatsapp.replied trigger<br/>→ lead scoring event"]
    J4 --> J5["5 · WhatsApp outbox → Meta"]
    J5 --> J6["6 · WhatsApp campaign queue"]
    J6 --> J7["7 · scheduled WhatsApp campaigns"]
    J7 --> J8["8 · due sequence runs"]
    J8 --> J9["9 · lead inactivity triggers"]
    J9 --> J10["10 · expire conversation states"]
    J10 --> UNLOCK["workerBusy = false"]
    UNLOCK --> TIMER

    J1 -.->|error| CATCH["log error"]
    J5 -.->|error| CATCH
    CATCH --> UNLOCK
```

---

## 9. Automation execution

An automation is a **trigger** plus an ordered list of **actions**, up to 20, optionally with
conditions and branching. It is not executed inline when the trigger fires: a trigger event is
recorded, a run is queued, and the worker executes it. That indirection is what makes delays and
retries possible.

**Triggers** come from `automation_trigger_events` — written by the lead intelligence engine
(`lead.score_changed`, `lead.priority_changed`, `lead.became_hot`, `lead.inactive`), by WhatsApp
ingestion (`whatsapp.replied`), and by CRM record changes.

**Actions** — eight types are implemented:

| Action | Effect |
|---|---|
| `condition.branch` | Evaluates a condition and jumps to the true or false action index |
| `delay` | Schedules the next step at an absolute time, or after N minutes / hours / days |
| `task.create` | Creates a task; in test mode it is simulated, not written |
| `lead.update` | Updates lead fields, including status and score |
| `lead.tag` | Adds or removes lead tags |
| `deal.stage` | Moves a deal to a pipeline stage |
| `email.send` | Queues an email through the email runtime |
| `whatsapp.send` | Queues a WhatsApp message through the WhatsApp outbox |

Each step is recorded in `automation_run_steps` with its own status, so a run is auditable
step by step; `test-run` exercises the whole path without side effects, and a queued or running
run can be cancelled by an admin.

*Source: `backend/src/lib/automation-runtime.ts` (`recordTriggerEvent`, `enqueueAutomationRun`,
`processAutomationRun`, `evaluateActionCondition`, `cancelAutomationRun`),
`backend/src/modules/automation/`.*

```mermaid
flowchart TD
    subgraph fire["Trigger"]
        SRC1["lead score / priority / hot / inactive"]
        SRC2["whatsapp.replied"]
        SRC3["CRM record change"]
    end

    SRC1 --> TE[("automation_trigger_events<br/>deduplicated by eventKey")]
    SRC2 --> TE
    SRC3 --> TE

    TE --> MATCH{"active automation<br/>with this triggerType<br/>and matching triggerConfig?"}
    MATCH -->|no| DROP["no run"]
    MATCH -->|yes| ENQ["automation_runs<br/>status = queued"]

    ENQ --> CLAIM["worker: claimDueAutomationRuns<br/>status = running"]
    CLAIM --> STEP{"next action"}

    STEP --> COND{"action.condition<br/>satisfied?"}
    COND -->|no| SKIPSTEP["step skipped"] --> STEP

    COND -->|yes| TYPE{"action.type"}
    TYPE -->|condition.branch| BR["jump to onTrue /<br/>onFalse action index"] --> STEP
    TYPE -->|delay| DL["step status = scheduled<br/>run_at set"] --> WAIT["picked up on a later tick"] --> STEP
    TYPE -->|task.create| A1["create task<br/>or simulate in test mode"]
    TYPE -->|lead.update| A2["update lead fields / status / score"]
    TYPE -->|lead.tag| A3["add or remove tags"]
    TYPE -->|deal.stage| A4["move deal stage"]
    TYPE -->|email.send| A5["queue email → email runtime"]
    TYPE -->|whatsapp.send| A6["queue message → WhatsApp outbox"]
    TYPE -->|unknown| ERR["400 unsupported action type"]

    A1 --> REC
    A2 --> REC
    A3 --> REC
    A4 --> REC
    A5 --> REC
    A6 --> REC
    REC["automation_run_steps<br/>status · output · error"] --> MORE{"more actions?"}
    MORE -->|yes| STEP
    MORE -->|no| DONE["run status = completed"]
    ERR --> FAIL["run status = failed"]

    CANCEL["admin: POST /automation/runs/:id/cancel"] -.-> CANCELED["status = canceled"]
```

---

## 10. WhatsApp message flow

WhatsApp is the largest subsystem in the product — a workspace of its own with nine screens, its
own contacts, templates, campaigns, flow builder and analytics. It runs on the **Meta WhatsApp
Cloud API**, connected per company through Meta Embedded Signup, and a company can hold several
workspaces (`whatsapp_workspaces`), each with its own phone-number mappings and webhook key.

**Inbound.** Meta posts to a public webhook. The signature is verified against the app secret,
replays are rejected via `webhook_replay_guards`, and the raw event is **queued** rather than
processed inline — so Meta always gets a fast 200. The worker then drains the queue: it upserts
the contact profile and conversation, appends the message, and decides what should answer it —
an already-running chatbot flow, a keyword trigger, or an automation rule. Every ingested reply
also raises `whatsapp.replied` and a lead scoring event.

**Outbound.** Nothing is sent synchronously. Inbox replies, template sends, campaign messages and
automation actions all land in `whatsapp_outbox` with a status, and the worker sends them and
records delivery. Meta's own status callbacks (`accepted` → `sent` → `delivered` → `read`, or
`failed`) come back through the same webhook and update `whatsapp_message_events`, plus a cost row
in `whatsapp_message_costs` priced from the imported rate card.

**The 24-hour rule** is modelled explicitly: `whatsapp_sessions` tracks the customer-service
window, and `expireConversationStates` closes it. Outside the window only approved templates may
be sent, which is why template sync and approval status are first-class.

*Source: `backend/src/lib/whatsapp-runtime.ts`, `backend/src/lib/whatsapp-inbox.ts`,
`backend/src/lib/chatbot-flow-engine.ts`, `backend/src/lib/whatsapp-campaign-engine.ts`,
`backend/src/lib/whatsapp-pricing.ts`, `backend/src/modules/whatsapp*`.*

```mermaid
flowchart TB
    subgraph in["Inbound"]
        META1["Meta Cloud API"] -->|"POST /public/whatsapp/webhook/:webhookKey"| VER{"verify signature<br/>+ replay guard"}
        VER -->|fail| REJ["rejected"]
        VER -->|ok| QUEUE[("whatsapp_webhook_events<br/>status = queued")]
        QUEUE --> ACK["200 to Meta immediately"]
        QUEUE --> DRAIN["worker:<br/>processQueuedWhatsappWebhookEvents"]
        DRAIN --> KIND{"event kind"}
        KIND -->|message| UPSERT["upsert whatsapp_contact_profiles<br/>+ social_conversations<br/>+ social_messages"]
        KIND -->|status| STAT["whatsapp_message_events<br/>accepted → sent → delivered → read / failed"]
        STAT --> COST["whatsapp_message_costs<br/>priced from rate card"]

        UPSERT --> SESS["whatsapp_sessions<br/>open / refresh 24h window"]
        UPSERT --> DECIDE{"what answers this?"}
        DECIDE -->|"flow running"| RESUME["resume chatbot flow execution"]
        DECIDE -->|"keyword match"| KW["whatsapp_keyword_triggers<br/>→ start flow"]
        DECIDE -->|"rule match"| RULE["whatsapp_automation_rules"]
        DECIDE -->|"none"| HUMAN["stays in inbox for a human"]
        UPSERT --> SCORE["lead scoring event<br/>whatsapp.replied"]
        UPSERT --> TRIG[("automation_trigger_events")]
    end

    subgraph out["Outbound"]
        SRC1["Inbox reply<br/>text · media · template · interactive"]
        SRC2["Campaign contact"]
        SRC3["Automation whatsapp.send"]
        SRC4["Chatbot flow node response"]
        SRC1 --> WINDOW
        SRC2 --> WINDOW
        SRC3 --> WINDOW
        SRC4 --> WINDOW
        WINDOW{"inside 24h session?"}
        WINDOW -->|yes| FREE["free-form message allowed"]
        WINDOW -->|no| TPL["approved template required"]
        FREE --> OUTBOX
        TPL --> TPLCHK{"template approved<br/>by Meta?"}
        TPLCHK -->|no| BLOCK["status = blocked"]
        TPLCHK -->|yes| OUTBOX
        OUTBOX[("whatsapp_outbox<br/>queued → sending → sent<br/>retrying → failed")]
        OUTBOX --> SEND["worker:<br/>processQueuedWhatsappOutbox"]
        SEND --> META2["Meta Cloud API"]
    end

    RESUME --> SRC4
    KW --> SRC4
    RULE --> SRC3
    META2 -.->|"status callbacks"| META1

    subgraph cfg["Per-company configuration"]
        WS["whatsapp_workspaces<br/>WABA id · phone id · webhook key"]
        PM["whatsapp_phone_mappings"]
        WT["whatsapp_templates<br/>synced from Meta"]
        RC["whatsapp_pricing_rate_cards"]
    end
    WS -.-> META2
    WT -.-> TPLCHK
    RC -.-> COST
```

---

## 11. Email, campaign and sequence delivery with tracking

Three things send email — **campaigns** (one batch to an audience), **sequences** (multi-step,
per-recipient, timed) and the **outreach agent** (discovery plus automated first-touch). All three
converge on the same delivery path and the same tracking.

**Sending.** A sender identity comes from a connected email account — Gmail via OAuth, or
Resend/SMTP from configuration. The template is rendered with the recipient's merge context, a
row is written to `email_messages` with status `queued`, and the worker sends it.

**Tracking.** Three public endpoints feed events back:

- `GET /public/email/open/:token` — a tracking pixel, records `opened`
- `GET /public/email/click/:token` — a redirect, records `clicked` then forwards
- `POST /public/email/reply-webhook` and `/public/email/resend/webhook` — records `replied`,
  `delivered`, `failed`

Events land in `email_tracking_events`, roll up into `email_analytics_daily` for reporting, and
**feed back into lead scoring** — which is how an email open quietly raises a lead's score and can
trip an automation.

*Source: `backend/src/lib/email-runtime.ts`, `backend/src/lib/sequence-runtime.ts`,
`backend/src/lib/outreach-agent-runtime.ts`, `backend/src/lib/template-renderer.ts`,
`backend/src/modules/campaigns/`, `backend/src/modules/public-runtime/route.ts`.*

```mermaid
flowchart LR
    subgraph sources["What sends"]
        CAMP["Campaign<br/>POST /campaigns/:id/launch"]
        SEQ["Sequence<br/>steps with wait intervals"]
        OUT["Outreach agent<br/>POST /outreach/run-now"]
        AUTO["Automation<br/>email.send action"]
    end

    subgraph prep["Prepare"]
        AUD["Audience<br/>campaign_customers ·<br/>sequence_enrollments ·<br/>outreach_lists"]
        IDENT["Sender identity<br/>email_accounts /<br/>connected_email_accounts"]
        REND["template-renderer<br/>merge fields"]
    end

    CAMP --> AUD
    SEQ --> AUD
    OUT --> AUD
    AUTO --> REND
    AUD --> REND
    IDENT --> REND

    REND --> Q[("email_messages<br/>queued → sending → sent<br/>→ delivered / failed")]

    Q --> WORK["worker:<br/>processQueuedEmailMessages<br/>processEmailCampaignQueue<br/>processDueSequenceRuns"]

    WORK --> PROV{"provider"}
    PROV -->|"Gmail OAuth"| G["Gmail API"]
    PROV -->|"Resend"| R["Resend"]
    PROV -->|"SMTP"| S["SMTP server"]

    G --> INBOX["Recipient inbox"]
    R --> INBOX
    S --> INBOX

    INBOX -->|"image load"| OPEN["GET /public/email/open/:token"]
    INBOX -->|"link click"| CLICK["GET /public/email/click/:token<br/>→ redirect"]
    INBOX -->|"reply"| REPLY["POST /public/email/reply-webhook"]
    R -->|"delivery events"| RWH["POST /public/email/resend/webhook"]

    OPEN --> EV[("email_tracking_events<br/>sent · delivered · opened<br/>clicked · replied · failed")]
    CLICK --> EV
    REPLY --> EV
    RWH --> EV

    EV --> DAILY["email_analytics_daily"]
    EV --> SCORING["lead scoring events<br/>opened +4 · clicked +8 · replied +20"]
    EV --> DELIV["campaign_deliveries<br/>+ delivery log"]
    REPLY --> LEADC["create or update lead<br/>see §7"]

    DAILY --> REPORTS["Campaign analytics ·<br/>sequence analytics ·<br/>outreach dashboard"]
```

---

**Next:** [02 — Modules and Features](02-modules-and-features.md)
