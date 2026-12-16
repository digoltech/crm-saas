# 04 — Role Flows

What each role actually does: how they get in, where they land, their daily loop, and the walls
they hit. One diagram per role, then a cross-role view of a single lead travelling through the
whole system.

For the rules behind these flows, see [03 — Roles and Permissions](03-roles-and-permissions.md).

**Roles covered**

1. [Super Admin](#1-super-admin)
2. [Company Owner](#2-company-owner)
3. [Admin](#3-admin)
4. [Member — no custom role](#4-member--no-custom-role)
5. [Member with a custom role](#5-member-with-a-custom-role)
6. [Partner User](#6-partner-user)
7. [Public visitor](#7-public-visitor--no-account)
8. [Cross-role: one lead, every role](#8-cross-role--one-lead-every-role)

---

## 1. Super Admin

**Who** — a platform operator, identified by an active row in `super_admins`. Not a company role;
it sits beside whatever membership the account happens to hold.

**Getting in** — normal login. `requireAuth` resolves `isSuperAdmin` on every request, so the
*Super Admin* nav item appears immediately; the rest of the sidebar still follows their company
membership.

**What they can do**
- Platform summary — total companies, active plans, super-admin count
- Company inventory across every tenant: name, timezone, currency, created date, plan code, plan
  name, plan status, billing interval, seat limit, monthly price, active member count
- Change any company's subscription plan — code, name, status, interval, seats, price

**What they cannot do** — super admin does **not** grant access to any tenant's CRM data. Leads,
deals, conversations and documents still require an active membership in that company. Platform
oversight is deliberately metadata-only.

```mermaid
flowchart TD
    A["Login"] --> B["requireAuth<br/>resolves isSuperAdmin<br/>from super_admins"]
    B --> C{"active super admin?"}
    C -->|no| D["ordinary company experience"]
    C -->|yes| E["Super Admin nav item appears"]
    E --> F["/dashboard/super-admin"]
    F --> G["GET /admin/summary<br/>companies · active plans · super admins"]
    F --> H["GET /admin/companies<br/>cross-tenant inventory"]
    H --> I{"plan needs changing?"}
    I -->|yes| J["PATCH /companies/:id/plan<br/>code · status · interval<br/>seats · price"]
    I -->|no| H
    J --> H

    F -.->|"blocked"| K["Tenant CRM data<br/>still needs an active membership<br/>in that company"]

    style K fill:#fff3f3,stroke:#c66
```

---

## 2. Company Owner

**Who** — the person who completed onboarding and created the workspace. Role rank 3, the highest
company role.

**Getting in** — self-serve signup, email verification, then the onboarding wizard. Onboarding is
what creates the company, the starter plan on a 14-day trial with 5 seats, the first branch and
their own `owner` membership. It can run only once per account.

**Daily loop** — owners behave like admins most of the time. What is distinctly theirs is the
set-up and the money: company profile, branches, plan, roles, who is on the team.

**Full access** — every module, every admin-gated write. No module restriction applies to an owner.

**What they cannot do** — change their own subscription plan from inside the app *(that is a super
admin operation)*, and reach platform-wide data.

```mermaid
flowchart TD
    subgraph setup["First session — set the workspace up"]
        A1["Register + verify email"] --> A2["/company-onboarding"]
        A2 --> A3["company · address · timezone<br/>currency · first branch"]
        A3 --> A4["POST /auth/onboarding"]
        A4 --> A5["company + starter plan<br/>+ Main Branch + owner membership<br/>+ default settings"]
    end

    A5 --> B["/dashboard"]

    subgraph config["Configure — owner territory"]
        C1["Settings → pipelines and stages"]
        C2["Settings → lead sources"]
        C3["Settings → custom fields and tags"]
        C4["Settings → notification rules"]
        C5["Company → branches, business hours, branding"]
        C6["Team → custom roles, then invite people"]
        C7["Integrations → email, WhatsApp, LinkedIn, webhooks"]
    end

    B --> C1 --> C2 --> C3 --> C4
    B --> C5
    B --> C6
    B --> C7

    subgraph run["Run the business"]
        D1["Review dashboard + report"]
        D2["Watch pipeline and forecast"]
        D3["Approve automations and campaigns"]
        D4["Manage partners and their performance"]
        D5["Check plan, seats and trial status"]
    end

    C4 --> D1 --> D2 --> D3
    C6 --> D4
    C5 --> D5

    D5 -.->|"needs a plan change"| E["Super admin only —<br/>PATCH /companies/:id/plan"]
    style E fill:#fff3f3,stroke:#c66
```

---

## 3. Admin

**Who** — the operational manager of a workspace. Role rank 2. In practice this is the role the
product is built around: almost every configuration screen and every outbound-messaging control is
`minRole: admin`.

**Getting in** — invited by an owner or another admin with role `admin`; accepts the invite token,
signs up or signs in, and is attached to the company.

**Daily loop** — run the machine. Triage what came in, keep automation and campaigns healthy,
answer WhatsApp conversations, keep templates approved, keep the team unblocked.

**What is theirs alone (vs a member)** — every bold row in
[Matrix A](03-roles-and-permissions.md#matrix-a--module--role-by-operation): automation writes,
the whole Chatbot Flows module, lead scoring and routing rules, sequence creation and enrollment,
all social writes, every WhatsApp write, referral links, company profile and branches.

**What they cannot do** — nothing in the company is closed to an admin by role rank; only
super-admin routes are. Owner and admin differ by convention and by rank comparison, not by a
separate owner-only guard in the API.

```mermaid
flowchart LR
    subgraph morning["Start of day"]
        M1["Dashboard<br/>today's tasks · overdue · new leads"]
        M2["Notifications inbox"]
        M3["WhatsApp Inbox<br/>unanswered conversations"]
    end

    subgraph triage["Triage"]
        T1["Leads board<br/>new → qualified"]
        T2["Assign owners<br/>or let routing rules decide"]
        T3["Convert qualified → deal"]
        T4["Create follow-up tasks"]
    end

    subgraph build["Build and tune"]
        B1["Automation<br/>create · test-run · check run logs"]
        B2["Chatbot Flows<br/>edit · validate · publish version"]
        B3["Lead scoring rules<br/>+ routing rules"]
        B4["Sequences<br/>create · enroll"]
    end

    subgraph outbound["Outbound"]
        O1["Templates<br/>create · submit to Meta · refresh status"]
        O2["Campaigns<br/>audience · test email · launch"]
        O3["WhatsApp Campaigns<br/>audience segment · start · pause"]
        O4["Outreach agent<br/>run now · review replies"]
    end

    subgraph close["End of day"]
        E1["Report + Stats<br/>funnel · forecast · owner performance"]
        E2["WhatsApp Analytics<br/>delivery · reads · cost"]
        E3["Team<br/>invites · roles · seat usage"]
    end

    M1 --> T1
    M2 --> T1
    M3 --> T2
    T1 --> T2 --> T3 --> T4
    T4 --> B1
    B1 --> B2 --> B3 --> B4
    B4 --> O1 --> O2 --> O3 --> O4
    O4 --> E1 --> E2 --> E3
```

---

## 4. Member — no custom role

**Who** — a standard team member with no custom role attached. Role rank 1.

**The important nuance** — at the API layer this member is **not module-restricted**:
`requireModuleAccess` passes for anyone without a `custom_role_id`. What holds them back is role
rank (`requireRole("admin")`) and the sidebar, which hides every `minRole: admin` item.

**What they see** — Dashboard, Leads, Deals, Contacts, Tasks, Files, Meetings, Invite. That is the
whole sidebar.

**Daily loop** — execute. Work the leads assigned to them, move deals, keep tasks closed, book
meetings, attach files.

**Where they hit a wall**
- Automation, Chatbot Flows, Social writes, Lead Intelligence rules, Sequence creation — read-only
  or refused
- Every WhatsApp send, tag, template, campaign and connection operation — refused
- Team, Settings, Partners, Notifications, Social and the WhatsApp screens — not in the sidebar
- Referral links — refused

```mermaid
flowchart TD
    A["Login → /dashboard"] --> B["Dashboard<br/>my tasks today · my leads · overdue"]

    B --> C["Leads"]
    C --> C1["list / Kanban board"]
    C1 --> C2["open a lead"]
    C2 --> C3["add timeline note"]
    C2 --> C4["update status<br/>new → qualified → proposal"]
    C2 --> C5["convert to deal"]
    C2 --> C6["see score and priority<br/>read-only"]

    C5 --> D["Deals"]
    D --> D1["pipeline board<br/>move stage"]
    D1 --> D2["mark won / lost with reason"]

    B --> E["Tasks"]
    E --> E1["create · assign · complete"]
    E1 --> E2["follow-ups · reminders · calendar"]

    B --> F["Contacts"]
    F --> F1["profile with lead, deal,<br/>task and campaign history"]

    B --> G["Meetings"]
    G --> G1["schedule a meeting"]
    G1 --> G2["share a booking link"]

    B --> H["Files"]
    H --> H1["upload · attach to lead/deal/contact"]

    B --> I["Invite"]
    I --> I1["send an external invite"]

    C6 -.-> W["Read-only or refused:<br/>automation · chatbot flows<br/>scoring and routing rules<br/>sequence creation<br/>social writes<br/>all WhatsApp writes<br/>referral links"]
    style W fill:#fff3f3,stroke:#c66

    B -.-> X["Not in the sidebar:<br/>Team · Settings · Partners<br/>Notifications · Social<br/>Campaigns · Templates · Outreach<br/>Forms · Report · Stats<br/>WhatsApp CRM"]
    style X fill:#fff8e6,stroke:#c90
```

---

## 5. Member with a custom role

**Who** — a member whose membership carries a `custom_role_id`. The custom role is a name plus any
subset of the 27 module keys, so a company can model "Sales Rep", "Support Agent", "Marketing
Executive" or anything else without code changes.

**What changes**
- `requireModuleAccess` now bites: a module key not on the role returns
  *"Your custom role does not allow access to &lt;module&gt;"*.
- The sidebar switches filtering strategy: module-keyed items are matched **on the module list
  alone**, and `minRole` is skipped for them. So granting `campaigns` makes the Campaigns screen
  visible to a member even though its `minRole` is `admin`.

**The consequence worth planning for** — granting a module to a scoped member produces a
**visible but partially read-only screen**, not a hidden one. They will see Campaigns and be
refused the launch; see WhatsApp Inbox and be refused the send. Set expectations accordingly, or
pair the grant with an admin who can act.

**Role rank is unchanged.** A custom role cannot grant admin powers. Everything bold in Matrix A
still needs `admin`, and the entire Chatbot Flows module remains out of reach because it is
`requireRole("admin")` at module level.

**Example — a "Support Agent" role granted `contacts`, `tasks`, `whatsapp-inbox`,
`whatsapp-contacts`, `notifications`:**

```mermaid
flowchart TD
    A["Login"] --> B["requireTenant resolves<br/>customRoleId + customRoleModules"]
    B --> C["Sidebar filtered by module list<br/>minRole skipped for module items"]

    C --> V1["Visible: Dashboard<br/>no moduleKey, minRole member"]
    C --> V2["Visible: Contacts"]
    C --> V3["Visible: Tasks"]
    C --> V4["Visible: WhatsApp Inbox<br/>minRole admin, shown anyway"]
    C --> V5["Visible: WhatsApp Contacts"]
    C --> V6["Visible: Notifications"]
    C --> H1["Hidden: Leads · Deals · Files<br/>Meetings · everything else"]

    V2 --> A1["full CRUD on contacts"]
    V3 --> A2["full CRUD on tasks and follow-ups"]
    V6 --> A3["read, mark read, delete notifications"]

    V4 --> A4["read conversations and messages"]
    V4 --> A5["add internal notes"]
    V4 --> A6["mark read, typing indicator"]
    V4 --> R1["refused: send text / template /<br/>media / interactive — role ≥ admin"]
    V5 --> A7["read and export contacts"]
    V5 --> R2["refused: create, bulk import, tag"]

    B --> R3["403 on any other module:<br/>'Your custom role does not allow<br/>access to leads'"]

    style R1 fill:#fff3f3,stroke:#c66
    style R2 fill:#fff3f3,stroke:#c66
    style R3 fill:#fff3f3,stroke:#c66
    style H1 fill:#fff8e6,stroke:#c90
```

---

## 6. Partner User

**Who** — someone from an outside organisation that a company works with: a reseller, an agency, a
channel partner. They receive assigned leads and deals and work them in the host company's
workspace.

**How they are provisioned** — not by hand. The host company creates a partner company and a
partner user, then sends an external invite. On the partner's **first authenticated request**,
`ensurePartnerMembershipAssignmentsForUser` runs: it finds their `partner_users` rows, makes sure
each of those companies has a custom role named **"Partner"** carrying the 15 partner module keys,
and attaches a `member` membership bound to that role. The check runs on every request, so it also
**self-heals** — if someone edits the Partner role and strips modules, the next request restores
them.

**Multi-company access** — one partner account can hold memberships in several host companies.
With more than one, login lands on `/dashboard/company` — a company picker — instead of the
dashboard. The chosen company is remembered in session storage and sent as `x-company-id`.

**What they can reach** — the 15 partner modules: outreach, contacts, leads, deals, forms, tasks,
meetings, templates, campaigns, reports, documents, integrations, whatsapp-crm, whatsapp-inbox,
whatsapp-contacts. Plus their own partner dashboard at `GET /partners/me/dashboard`.

**What they cannot reach** — teams, settings, social, automation, partners, notifications, and the
seven administrative WhatsApp modules. **Settings is force-hidden** from a partner membership even
though `integrations` is granted.

**They can leave.** `DELETE /partners/me/companies/:companyId` lets a partner remove their own
access to a host company — the one destructive operation a partner holds.

```mermaid
flowchart TD
    subgraph host["Host company side"]
        H1["Partners → create partner company<br/>status active, access level"]
        H2["Partners → create partner user"]
        H3["Send external invite<br/>email · WhatsApp · link"]
    end

    H1 --> H2 --> H3

    subgraph join["Partner joins"]
        J1["Open invite link<br/>GET /companies/external-invite/:token"]
        J2["Sign up or sign in"]
        J3["First authenticated request"]
        J4["ensurePartnerMembershipAssignmentsForUser<br/>· find partner_users rows<br/>· ensure 'Partner' custom role<br/>· attach member membership"]
    end

    H3 --> J1 --> J2 --> J3 --> J4

    J4 --> K{"memberships in more<br/>than one company?"}
    K -->|yes| L["/dashboard/company<br/>company picker"]
    K -->|no| M["/dashboard"]
    L -->|"pick one, remembered<br/>and sent as x-company-id"| M

    subgraph work["Partner workspace"]
        W1["Partner dashboard<br/>GET /partners/me/dashboard"]
        W2["Assigned leads — work and convert"]
        W3["Assigned deals — move stages"]
        W4["Contacts · Tasks · Meetings · Files"]
        W5["Forms · Templates · Campaigns · Outreach<br/>visible, admin writes refused"]
        W6["WhatsApp Inbox and Contacts<br/>read + notes; sending refused"]
        W7["Report and Stats — own scope"]
    end

    M --> W1 --> W2 --> W3 --> W4
    M --> W5
    M --> W6
    M --> W7

    M --> X["Leave this company<br/>DELETE /partners/me/companies/:companyId"]

    J4 -.-> BLOCK["No access: teams · settings · social<br/>automation · partners · notifications<br/>WhatsApp integrations / campaigns /<br/>templates / flow-builder / analytics / settings"]
    style BLOCK fill:#fff3f3,stroke:#c66
```

---

## 7. Public visitor — no account

**Who** — anyone on the internet. They never authenticate, never see the dashboard, and only ever
touch `/api/v1/public/*`. This is still a role worth documenting, because it is how most leads
enter the system.

**What they can do**

| Action | Endpoint | Protection |
|---|---|---|
| View a published form | `GET /public/forms/:slug` | published status only |
| Submit a form | `POST /public/forms/:slug/submit` | rate limit + optional CAPTCHA |
| View a booking page | `GET /public/meetings/:typeSlug/:hostSlug` | — |
| See free slots | `…/slots` | availability + breaks |
| Book a meeting | `POST …/book` | rate limit |
| View or reschedule a booking | `GET \| POST /public/meetings/bookings/:token` | token-scoped |
| Accept an invite | `GET /auth/invite/:token`, `GET /companies/external-invite/:token` | token-scoped |
| Trigger email tracking | `GET /public/email/open/:token`, `/click/:token` | token-scoped |
| Send a WhatsApp message to the business | Meta → `POST /public/whatsapp/webhook/:key` | signature + replay guard |

**What happens behind each one** — a form submission or an inbound WhatsApp message creates or
touches a lead, writes a scoring event, runs routing, raises a notification and appends an
automation trigger. The visitor is the first step of the pipeline in §7 of
[01 — System Flow](01-system-flow.md#7-inbound-capture-and-lead-intelligence-pipeline).

```mermaid
flowchart TD
    V(["Public visitor"])

    V --> F["/forms/:slug<br/>hosted form"]
    F --> F1["POST /public/forms/:slug/submit<br/>rate-limited, CAPTCHA aware"]
    F1 --> F2["form_responses<br/>+ source URL, referer, UA, hashed IP"]
    F2 --> LEAD

    V --> M["/meeting/:type/:host<br/>booking page"]
    M --> M1["GET …/slots<br/>availability minus breaks<br/>minus existing meetings"]
    M1 --> M2["POST …/book"]
    M2 --> M3["meeting + attendees<br/>+ confirmation email"]
    M3 --> M4["/meeting/bookings/:token<br/>view or reschedule"]
    M3 --> LEAD

    V --> W["Sends a WhatsApp message"]
    W --> W1["Meta → POST /public/whatsapp/webhook/:key"]
    W1 --> W2["signature verify + replay guard<br/>→ queued, 200 returned"]
    W2 --> LEAD

    V --> E["Opens or clicks a tracked email"]
    E --> E1["GET /public/email/open/:token — pixel"]
    E --> E2["GET /public/email/click/:token — redirect"]
    E1 --> EV["email_tracking_events"]
    E2 --> EV
    EV --> LEAD

    V --> I["Opens an invite link"]
    I --> I1["GET /auth/invite/:token<br/>or /companies/external-invite/:token"]
    I1 --> I2["sign up → membership<br/>becomes Member, Admin or Partner"]

    LEAD[("Lead created or updated<br/>→ scored → routed → assigned<br/>→ notified → automation triggered")]
```

---

## 8. Cross-role — one lead, every role

How a single lead moves across roles, from the public form to the owner's report. This is the
product in one picture.

```mermaid
sequenceDiagram
    autonumber
    actor PUB as Public visitor
    participant SYS as System / worker
    actor MEM as Member
    actor ADM as Admin
    actor PTR as Partner User
    actor OWN as Owner
    actor SA as Super Admin

    PUB->>SYS: Submits the hosted form
    SYS->>SYS: form_responses → create lead
    SYS->>SYS: scoring event "form.submitted" +18
    SYS->>SYS: routing rule picks an owner
    SYS->>SYS: assignment audit + notification
    SYS-->>MEM: notification "new lead assigned"

    MEM->>SYS: Opens the lead, adds a timeline note
    MEM->>SYS: Status new → qualified
    SYS->>SYS: scoring event +15 → priority band rises
    SYS->>SYS: trigger lead.priority_changed

    SYS-->>ADM: automation run queued
    ADM->>SYS: Reviews the automation run log
    ADM->>SYS: Enrolls the lead in a sequence
    SYS->>PUB: Sequence step 1 — email sent
    PUB->>SYS: Opens, then clicks
    SYS->>SYS: scoring +4, +8 → lead.became_hot

    PUB->>SYS: Replies on WhatsApp
    SYS->>SYS: webhook queued → ingested
    SYS->>SYS: scoring "whatsapp.replied" +25
    SYS-->>ADM: conversation in the WhatsApp Inbox
    ADM->>PUB: Replies inside the 24h session window

    ADM->>SYS: Assigns the lead to a partner company
    SYS-->>PTR: lead appears on the partner dashboard
    PTR->>SYS: Works the lead, converts it to a deal
    PTR->>SYS: Moves the deal through pipeline stages
    PTR->>SYS: Marks it won

    SYS->>SYS: deal_activities + forecast updated
    OWN->>SYS: Reviews report, forecast and partner performance
    OWN->>SYS: Checks seat usage against the plan
    OWN-->>SA: Requests a plan upgrade
    SA->>SYS: PATCH /companies/:id/plan
```

---

**Next:** [05 — Gap Analysis](05-gap-analysis.md)
