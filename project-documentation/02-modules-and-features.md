# 02 — Modules and Features

The complete module inventory, and the features inside each module.

Every feature listed here is backed by a real route or screen in the repository. Features that
exist in the code but are **not** in the original `SaaS_CRM_Modules.docx` scope are marked
**★** — see [05-gap-analysis.md](05-gap-analysis.md) for the other direction.

Access notation used throughout:

- `module:<key>` — requires the module key in the member's custom role
- `role ≥ admin` — requires company role admin or owner
- `super admin` — platform-level only
- `public` — no authentication

---

## Module map

The product has **27 permission modules** (`backend/src/lib/company-role-modules.ts`) exposed
through **32 API modules** and grouped into six navigation sections in the UI.

| # | Module | Nav group | UI route | API base | Module key | Min nav role |
|---|---|---|---|---|---|---|
| 1 | Dashboard | Home | `/dashboard` | `/reports` | — | member |
| 2 | Company & Branches | Home | `/dashboard/company` | `/companies` | — | member (partner) |
| 3 | Report | Home | `/dashboard/report` | `/reports` | `reports` | admin |
| 4 | Contacts | CRM | `/dashboard/contacts` | `/customers` | `contacts` | member |
| 5 | Leads | CRM | `/dashboard/leads` | `/leads` | `leads` | member |
| 6 | Deals | CRM | `/dashboard/deals` | `/deals` | `deals` | member |
| 7 | Tasks & Follow-ups | CRM | `/dashboard/tasks` | `/tasks` | `tasks` | member |
| 8 | Forms | CRM | `/dashboard/forms` | `/forms` | `forms` | admin |
| 9 | Notifications | CRM | `/dashboard/notifications` | `/notifications` | `notifications` | admin |
| 10 | Outreach | Marketing | `/dashboard/outreach` | `/outreach` | `outreach` | admin |
| 11 | Campaigns | Marketing | `/dashboard/campaigns` | `/campaigns` | `campaigns` | admin |
| 12 | Templates | Marketing | `/dashboard/templates` | `/templates` | `templates` | admin |
| 13 | Files / Documents | Marketing | `/dashboard/documents` | `/documents` | `documents` | member |
| 14 | Social | Marketing | `/dashboard/social` | `/social` | `social` | admin |
| 15 | WhatsApp Dashboard | WhatsApp CRM | `/dashboard/whatsapp-crm` | `/whatsapp` | `whatsapp-crm` | admin |
| 16 | WhatsApp Integrations | WhatsApp CRM | `…/integrations` | `/whatsapp-workspaces` | `whatsapp-integrations` | admin |
| 17 | WhatsApp Inbox | WhatsApp CRM | `…/inbox` | `/whatsapp/inbox` | `whatsapp-inbox` | admin |
| 18 | WhatsApp Contacts | WhatsApp CRM | `…/contacts` | `/whatsapp/contacts` | `whatsapp-contacts` | admin |
| 19 | WhatsApp Campaigns | WhatsApp CRM | `…/campaigns` | `/whatsapp/campaigns` | `whatsapp-campaigns` | admin |
| 20 | WhatsApp Templates | WhatsApp CRM | `…/templates` | `/whatsapp-templates` | `whatsapp-templates` | admin |
| 21 | WhatsApp Flow Builder | WhatsApp CRM | `…/flow-builder` | `/whatsapp/keyword-triggers` | `whatsapp-flow-builder` | admin |
| 22 | WhatsApp Analytics | WhatsApp CRM | `…/analytics` | `/whatsapp/analytics` | `whatsapp-analytics` | admin |
| 23 | WhatsApp Settings | WhatsApp CRM | `…/settings` | `/whatsapp/settings` | `whatsapp-settings` | admin |
| 24 | Meetings | Users | `/dashboard/meetings` | `/meetings` | `meetings` | member |
| 25 | Team & Users | Users | `/dashboard/team` | `/users`, `/auth/invite` | `teams` | admin |
| 26 | Partners | Users | `/dashboard/partners` | `/partners` | `partners` | admin |
| 27 | Settings | Users | `/dashboard/settings` | `/settings` | `settings` | admin |
| 28 | Integrations | Add-ons | `/dashboard/integrations` | `/settings/integrations` | `integrations` | admin |
| 29 | Stats | Add-ons | `/dashboard/reports` | `/reports` | `reports` | admin |
| 30 | Invite | Add-ons | `/dashboard/invite` | `/companies/external-invites` | — | member |
| 31 | Super Admin | Add-ons | `/dashboard/super-admin` | `/admin` | — | super admin |
| 32 | Automation | — (CRM hidden group) | `/dashboard/automation` | `/automation` | `automation` | admin |
| 33 | Chatbot Flows | — | `/dashboard/chatbot-flows` | `/chatbot-flows` | `automation` | admin |
| 34 | Lead Intelligence | — (inside Leads) | `/dashboard/leads` | `/lead-intelligence` | — | member / admin |
| 35 | Sequences | — (inside Campaigns) | `/dashboard/campaigns` | `/sequences` | — | member / admin |
| 36 | Public Runtime | — | `/forms/*`, `/meeting/*` | `/public` | — | public |

Two modules have no permission key of their own and sit under neighbours: **Lead Intelligence**
(`/lead-intelligence`, tenant-guarded with admin-only writes) and **Sequences** (`/sequences`,
same pattern). **Chatbot Flows** reuses the `automation` key.

---

# Home

## 1. Dashboard

**Purpose** — Operational overview for pipeline, meetings, follow-ups, documents, campaigns and
partner-driven revenue.

**Features**
- Today's tasks, overdue follow-ups and upcoming meetings
- New lead counters and pipeline summary by stage
- Deal value forecast
- Recent activity feed across leads, deals, tasks, meetings, documents
- Top deals by value
- Campaign performance snapshot
- Partner performance snapshot
- Quick add for lead, task and deal
- **★** Dedicated deep-analytics view — lead velocity, source mix, forecast trend, stage value concentration
- **★** Workspace health view — conversion quality, task pressure, meeting cadence, campaign diagnostics

**Screens** — `/dashboard`, `/dashboard/analytics`, `/dashboard/health`,
`/dashboard/recent-activity`, `/dashboard/top-deals`

**API** — `GET /reports/dashboard`, `GET /reports/summary`, `GET /tasks/summary`,
`GET /deals/forecast`, `GET /notifications/overview`

**Data** — reads across `leads`, `deals`, `tasks`, `meetings`, `campaigns`, `documents`,
`partner_companies`

---

## 2. Company & Branches

**Purpose** — Choose the company to work in, review the active company profile, and manage
branches and partner access.

**Features**
- Company profile: name, website, address, country/state/city
- Timezone and currency
- Business hours per weekday, with open/close times
- Branches (stores) — create, rename, update; "Main Branch" is created at onboarding
- Custom branding: company label, primary colour, accent colour, logo URL
- Subscription plan view: plan code, status, billing interval, seat limit, monthly price, trial end
- **★** Company switcher for users holding memberships in more than one company
- **★** Partner users can leave a company themselves

**Screens** — `/dashboard/company`, `/dashboard/company-admin`, `/company-onboarding`,
`/company-onboarding-tour`

**API**
| Route | Access |
|---|---|
| `GET /companies/current` | tenant |
| `GET /companies/current/plan` | tenant |
| `PATCH /companies/current` | role ≥ admin |
| `POST /companies/stores` · `PATCH /companies/stores/:storeId` | role ≥ admin |
| `PATCH /companies/:companyId/plan` | super admin |
| `GET /partners/me/companies` · `DELETE /partners/me/companies/:companyId` | auth |

**Data** — `companies`, `company_plans`, `company_settings`, `stores`, `company_memberships`

---

## 3. Report & Stats

**Purpose** — Reporting, funnel analytics, owner performance and conversion analytics for the
active workspace.

**Features**
- Lead reports: volume, source mix, conversion rate
- Deal reports: stage distribution, win/loss, lost reasons
- Revenue forecast charts
- Owner / team performance comparison
- Partner performance
- Campaign performance reporting
- **★** Funnel analytics with stage-to-stage conversion

**Screens** — `/dashboard/report` (general reporting), `/dashboard/reports` (detailed stats)

**API** — `GET /reports`, `GET /reports/dashboard`, `GET /reports/summary` — all `module:reports`

**Data** — aggregates `leads`, `deals`, `campaigns`, `campaign_deliveries`,
`email_analytics_daily`, `partner_companies`

---

# CRM

## 4. Contacts / Customers

**Purpose** — Sort, search and filter contact records with linked lead, deal, task and campaign
history.

**Features**
- Contact list with search, sort and filters
- Contact profile with full history: leads, deals, tasks, campaigns
- Create and edit contacts
- Tags and company-defined custom fields
- CSV import with a **preview step before committing** ★
- Convert a contact to a lead, or to a deal
- Soft delete with restore, plus permanent delete

**Screens** — `/dashboard/contacts`, `/dashboard/contacts/new`,
`/dashboard/contacts/[contactId]`, `/dashboard/customers`, `/dashboard/customers/[customerId]`

**API** — all `module:contacts`
`GET /customers` · `GET /customers/:id/history` · `POST /customers` ·
`POST /customers/import-preview` · `POST /customers/import` · `POST /customers/import-csv` ·
`PATCH /customers/:id` · `DELETE /customers/:id` · `POST /customers/:id/restore` ·
`DELETE /customers/:id/permanent` · `POST /customers/:id/convert-to-lead` ·
`POST /customers/:id/convert-to-deal`

**Data** — `customers`, `contact_tags`, `company_settings.customFields`

**Feeds** — Leads, Deals, Campaign audiences, Tasks, Documents

---

## 5. Leads

**Purpose** — Import, triage and convert tenant-scoped leads from one workspace.

**Features**
- Lead list and **Kanban board** by status
- Create a lead with source metadata and enriched contact context
- CSV import
- Bulk update and filters
- Assignment to a team member, or to a partner
- Lead notes and a full activity timeline
- Per-lead change history
- Convert to deal / to contact
- Soft delete, restore, permanent delete
- **★** Lead score, priority band and score history (see Lead Intelligence)
- **★** Automatic routing with an assignment audit trail

**Screens** — `/dashboard/leads`, `/dashboard/leads/new`, `/dashboard/leads/[leadId]`

**API** — all `module:leads`
`GET /leads` · `GET /leads/board` · `GET /leads/:id/history` · `POST /leads` ·
`POST /leads/bulk-update` · `POST /leads/import-csv` · `PATCH /leads/:id` ·
`GET|POST /leads/:id/timeline` · `DELETE /leads/:id` · `POST /leads/:id/restore` ·
`DELETE /leads/:id/permanent` · `POST /leads/:id/convert`

**Data** — `leads`, `lead_activities`, `lead_score_history`, `lead_assignment_audits`

**Fed by** — Forms, WhatsApp inbox, Social inbox, Outreach replies, routing rules

---

## 6. Deals

**Purpose** — Tenant-scoped deals workspace with timeline tracking for lifecycle changes.

**Features**
- Pipeline board with drag-between-stage movement
- **Multiple pipelines**, each with its own stage list, configured per company
- Create a deal, or convert one from a lead or contact
- Deal value and forecast endpoint
- Won / lost tracking with lost reasons
- Deal notes and timeline
- Bulk update across deals
- Per-deal change history
- Convert a deal back to a lead
- Soft delete

**Screens** — `/dashboard/deals`, `/dashboard/deals/[dealId]`

**API** — all `module:deals`
`GET /deals` · `GET /deals/board` · `GET /deals/forecast` · `GET /deals/:id/history` ·
`POST /deals` · `POST /deals/bulk-update` · `PATCH /deals/:id` ·
`GET|POST /deals/:id/timeline` · `DELETE /deals/:id` · `POST /deals/:id/convert-to-lead`

**Data** — `deals`, `deal_activities`, `company_settings.dealPipelines`

---

## 7. Tasks & Follow-ups

**Purpose** — Task execution workspace with overdue visibility, due-date planning and month
calendar coverage.

**Features**
- Task creation with type, priority, due date and description
- Assignment to a team member; assignee picker
- Association with a lead, deal or contact
- **Follow-ups as a separate entity** with their own statuses — pending, completed, missed, cancelled ★
- Reminders: configurable minutes-before, plus manual "send reminder now"
- Overdue status and overdue alerts
- Month calendar view
- Task summary counters
- Recurring task flag and recurrence rule *(stored on the record; no occurrence generator — see gap analysis)*

**Screens** — `/dashboard/tasks`, `/dashboard/tasks/[taskId]`

**API** — all `module:tasks`
`GET /tasks` · `GET /tasks/:id` · `GET /tasks/assignees` · `GET /tasks/association-options` ·
`GET /tasks/summary` · `GET /tasks/calendar` · `GET /tasks/reminders` · `GET /tasks/follow-ups` ·
`POST /tasks` · `POST /tasks/follow-ups` · `POST /tasks/:id/send-reminder` ·
`PATCH /tasks/:id` · `PATCH /tasks/follow-ups/:id` · `DELETE /tasks/:id` ·
`DELETE /tasks/follow-ups/:id`

**Data** — `tasks`, `follow_ups`, `task_associations`

---

## 8. Forms ★

**Purpose** — Create hosted lead-capture forms, publish them, and review response submissions.

**Features**
- Visual form builder: 8 field types — text, email, phone, textarea, select, radio, checkbox, url
- Per-field label, placeholder, help text, required flag, half/full width, options
- Theming: heading, subheading, submit button text, primary colour, background colour
- Response behaviour: thank-you title and body, CAPTCHA toggle
- Publish / unpublish / archive / unarchive lifecycle
- Hosted public page at `/forms/[slug]` plus an embed snippet
- Response inbox per form, with CSV export
- Submissions create or update a lead automatically, and capture source URL, referer, user agent and a hashed IP
- Soft delete, restore, permanent delete

**Screens** — `/dashboard/forms`, `/dashboard/forms/new`, `/dashboard/forms/[formId]`,
public `/forms/[slug]`

**API** — authenticated routes `module:forms`; public submit is rate-limited
`GET /forms` · `POST /forms` · `GET|PATCH /forms/:id` · `POST /forms/:id/publish` ·
`POST /forms/:id/unpublish` · `POST /forms/:id/archive` · `POST /forms/:id/unarchive` ·
`DELETE /forms/:id` · `POST /forms/:id/restore` · `DELETE /forms/:id/permanent` ·
`GET /forms/:id/responses` · `GET /forms/:id/export` ·
`GET /public/forms/:slug` · `POST /public/forms/:slug/submit`

**Data** — `forms`, `form_responses`

---

## 9. Notifications

**Purpose** — Company-scoped alert inbox for lead, deal, task and campaign activity with read
state management.

**Features**
- Four alert types: lead, deal, task, campaign
- Notification list with unread counts and an overview summary
- Mark one / mark all as read, delete
- Preview endpoint for the header bell
- **★** Live stream endpoint for push-style delivery without polling
- Notification rules in Settings control what generates an alert: email alerts, task reminders, overdue digest, deal stage alerts, campaign alerts

**Screens** — `/dashboard/notifications`

**API** — all `module:notifications`
`GET /notifications` · `GET /notifications/list` · `GET /notifications/overview` ·
`GET /notifications/preview` · `GET /notifications/stream` · `PATCH /notifications/read-all` ·
`POST /notifications/mark-all-read` · `PATCH /notifications/:id` ·
`POST /notifications/:id/read` · `DELETE /notifications/:id`

**Data** — `notifications`, `notification_states`, `company_settings.notificationRules`

---

# Marketing

## 10. Outreach — Email Outreach Agent ★

**Purpose** — AI-driven discovery, contact curation, template preview and automated outreach.

**Features**
- Outreach accounts — target companies to pursue
- Outreach contacts per account, with status: pending, sent, opened, replied, bounced
- Outreach lists and list membership for grouped sending
- CSV import of accounts and contacts
- Template preview before sending
- Send to a single contact, or to a whole list
- "Run now" to trigger an agent run immediately
- Scheduled runs with configurable frequency and search behaviour
- Outreach dashboard with run history
- Optional LinkedIn lead-add behaviour

**Screens** — `/dashboard/outreach`, `/dashboard/outreach/leads`,
`/dashboard/outreach/add-lead`, `/dashboard/outreach/templates`, `/dashboard/outreach/settings`

**API** — all `module:outreach`
`GET /outreach/dashboard` · `GET|POST /outreach/accounts` · `PATCH|DELETE /outreach/accounts/:id` ·
`GET|POST /outreach/contacts` · `PATCH|DELETE /outreach/contacts/:id` ·
`GET|POST /outreach/lists` · `POST /outreach/lists/:id/members` · `POST /outreach/import-csv` ·
`POST /outreach/examples` · `POST /outreach/templates/preview` · `POST /outreach/templates/send` ·
`POST /outreach/templates/send-list` · `POST /outreach/run-now`
Settings: `GET|PATCH /settings/outreach-agent` — `module:settings`

**Data** — `outreach_accounts`, `outreach_contacts`, `outreach_lists`, `outreach_list_members`,
`outreach_agent_runs`, `company_settings.outreachAgent`

---

## 11. Campaigns

**Purpose** — Outbound campaigns, template rendering, sender identities and runtime delivery hooks.

**Features**
- Create a campaign per channel; channel-specific creation screens
- Audience selection from contacts and lists
- Email campaigns with template rendering
- Campaign scheduling and launch
- Status lifecycle: draft → scheduled → active → completed, with pause
- Sender identity management: connect email accounts, set a default, disconnect
- Send a test email before launching
- Delivery log and per-recipient delivery records
- Campaign analytics: sent, delivered, opened, clicked, replied, failed
- Soft delete, restore, permanent delete

**Screens** — `/dashboard/campaigns`, `/dashboard/campaigns/add`,
`/dashboard/campaigns/add/[channel]`

**API** — all `module:campaigns`
`GET /campaigns` · `GET /campaigns/list` · `GET /campaigns/delivery-log` ·
`GET|POST /campaigns/email-accounts` · `POST /campaigns/email-accounts/:id/set-default` ·
`DELETE /campaigns/email-accounts/:id` · `POST /campaigns/test-email` · `POST /campaigns` ·
`POST /campaigns/:id/launch` · `PATCH /campaigns/:id` · `DELETE /campaigns/:id` ·
`POST /campaigns/:id/restore` · `DELETE /campaigns/:id/permanent`

**Data** — `campaigns`, `campaign_customers`, `campaign_deliveries`, `email_accounts`,
`email_messages`, `email_tracking_events`

---

## 12. Sequences ★

**Purpose** — Multi-step, timed outbound sequences across email and WhatsApp.

**Features**
- Sequence definitions with status: draft, active, paused, archived
- Ordered steps, each on a channel — email or WhatsApp — with a wait interval
- Enroll leads or contacts into a sequence
- Per-enrollment run tracking: queued, running, completed, failed, skipped, cancelled
- Sequence analytics
- Steps execute on the background worker, so waits are real elapsed time

**Screens** — surfaced inside Campaigns and Automation

**API** — tenant-guarded, writes `role ≥ admin`
`GET /sequences` · `GET /sequences/list` · `POST /sequences` (admin) ·
`GET /sequences/:id/steps` · `GET /sequences/:id/analytics` ·
`POST /sequence-enrollments/:id` (admin) · `GET /sequence-enrollments/:id` ·
`GET /sequence-runs/:id`

**Data** — `sequence_definitions`, `sequence_steps`, `sequence_enrollments`, `sequence_runs`

---

## 13. Templates

**Purpose** — Reusable templates for the active company.

**Features**
- Five template types: **email, whatsapp, sms, task, pipeline**
- Guided two-step creation flow with live preview
- Merge-field rendering shared with campaigns, sequences, automation and outreach
- Soft delete, restore, permanent delete

> `sms` is a valid template type and templates can be stored, but there is no SMS send path in
> the runtime — see [gap analysis](05-gap-analysis.md).

**Screens** — `/dashboard/templates`, `/dashboard/templates/new`

**API** — all `module:templates`
`GET /templates` · `GET /templates/list` · `GET /templates/:id` · `POST /templates` ·
`PATCH /templates/:id` · `DELETE /templates/:id` · `POST /templates/:id/restore` ·
`DELETE /templates/:id/permanent`

**Data** — `templates`

---

## 14. Files / Documents

**Purpose** — Search uploaded files, manage shared folders, and keep lead and deal attachments in
one company-scoped index.

**Features**
- Upload files to Supabase Storage
- Folder organisation
- Attach to a lead, deal or customer — or keep as general
- Branch-scoped documents
- Search and filter the company file index
- Inline open and direct download, via signed access
- Remarks on a file, and metadata: original name, MIME type, size
- Bulk delete, plus soft delete per file
- Association options endpoint to pick what a file attaches to
- Documents integration: intake email address, storage path, auto-attach to records

**Screens** — `/dashboard/documents`, `/dashboard/documents/files/[documentId]`,
`/dashboard/integrations/documents`

**API** — all `module:documents`
`GET /documents` · `GET /documents/list` · `GET /documents/association-options` ·
`POST /documents/upload` · `POST /documents/bulk-delete` · `GET|PATCH /documents/:id` ·
`GET /documents/:id/open` · `GET /documents/:id/download` · `DELETE /documents/:id`

**Data** — `documents`, Supabase Storage bucket

---

## 15. Social

**Purpose** — Connected social accounts, inbound conversation capture, ownership assignment and
conversion into leads.

**Features**
- Connect accounts on four platforms: **instagram, facebook, whatsapp, linkedin**
- Account status tracking: connected / disconnected
- Social inbox with conversation list and message thread
- Conversation status: open, assigned, closed
- Capture an inbound conversation as a tracked record
- Reply from the inbox
- Assign a conversation to an owner
- Convert a conversation to a lead
- WhatsApp bridge: send, test-send, delivery log
- **★** Inbox actions with a status timeline — assign, take over, resolve

**Screens** — `/dashboard/social`, `/dashboard/integrations/linkedin`

**API** — tenant-guarded; every write is `role ≥ admin`
`GET /social` · `GET /social/accounts` · `POST|PATCH|DELETE /social/accounts…` (admin) ·
`GET /social/inbox` · `POST /social/capture` (admin) ·
`GET|POST /social/inbox/:id/messages` · `PATCH /social/inbox/:id` (admin) ·
`POST /social/inbox/:id/convert-to-lead` (admin) ·
`POST /social/whatsapp/send` · `POST /social/whatsapp/test-send` (admin) ·
`GET /social/whatsapp/log` ·
`POST /social/whatsapp-inbox-actions/:id/assign|takeover|resolve` (admin) ·
`GET /social/whatsapp-inbox-actions/:id/status-timeline`

**Data** — `social_accounts`, `social_conversations`, `social_messages`,
`conversation_participants`, `conversation_tags`, `conversation_notes`

---

# Automation

## 16. Automation

**Purpose** — Trigger-based workflows with multi-step actions and recent execution logs.

**Features**
- Automation builder: one trigger, up to 20 ordered actions
- Trigger conditions via `triggerConfig`
- Eight action types: `condition.branch`, `delay`, `task.create`, `lead.update`, `lead.tag`, `deal.stage`, `email.send`, `whatsapp.send`
- Per-action conditions, and branching to a true/false action index
- Multi-step workflows with real time delays — absolute time, or N minutes / hours / days
- Status: active / paused
- **Test mode** — a test run executes the whole path without writing side effects ★
- Automation run logs with per-step status, output and error
- Cancel a queued or running run
- Channel metadata for channel-aware automations

**Screens** — `/dashboard/automation`

**API** — tenant-guarded; all writes `role ≥ admin`
`GET /automation` · `GET /automation/list` · `GET /automation/runs` ·
`GET /automation/runs/:runId` · `POST /automation/runs/:runId/cancel` (admin) ·
`POST /automation` (admin) · `PATCH /automation/:id` (admin) ·
`POST /automation/:id/test-run` (admin) · `DELETE /automation/:id` (admin)

**Data** — `automations`, `automation_runs`, `automation_run_steps`, `automation_trigger_events`

---

## 17. Chatbot Flows ★

**Purpose** — Build WhatsApp chatbot flows visually, validate them against the backend, and test
execution without leaving the canvas.

**Features**
- Visual flow canvas with node-based design
- Entry channel: WhatsApp
- Flow status: draft, published, archived
- **Versioning** — create versions, list them, publish a specific version
- Server-side flow validation before publish
- Test run from the canvas
- Execution tracking: running, paused, completed, failed, cancelled
- Per-execution logs, node by node
- Response rendering with merge context, and conditional next-node resolution

**Screens** — `/dashboard/chatbot-flows`, `/dashboard/whatsapp-crm/flow-builder`,
`/dashboard/whatsapp-crm/flow-builder/new`

**API** — `requireAnyModuleAccess(["automation","whatsapp-flow-builder"])` **and** `role ≥ admin`
for the whole module
`GET /chatbot-flows` · `GET /chatbot-flows/list` · `POST /chatbot-flows` ·
`GET|PATCH|DELETE /chatbot-flows/:flowId` · `GET|POST /chatbot-flows/:flowId/versions` ·
`POST /chatbot-flows/:flowId/publish` · `POST /chatbot-flows/:flowId/test-run` ·
`GET /chatbot-flows/:flowId/executions` · `GET /chatbot-flows/executions/:executionId`

**Data** — `chatbot_flows`, `chatbot_flow_versions`, `chatbot_flow_executions`,
`chatbot_flow_execution_logs`, `conversation_states`

---

## 18. Lead Intelligence ★

**Purpose** — Score, prioritise and route leads automatically, with an audit trail.

**Features**
- **Lead scoring rules** — match on event type, channel and conditions; each rule carries a weight and priority order
- Seed a default rule set in one call
- Manual score events and manual adjustments
- Per-lead score history, and recalculation on demand
- Priority bands derived from score, raising `lead.priority_changed` and `lead.became_hot`
- Lead prioritisation summary and a preview before applying
- **Lead routing rules** — assign an owner automatically; route a specific lead on demand
- Lead assignment audits — who was assigned, when and why
- Inactivity detection raising `lead.inactive`

**Screens** — surfaced inside Leads and Settings

**API** — tenant-guarded; every write `role ≥ admin`
`GET /lead-intelligence` · `GET /lead-prioritization/summary` · `GET /lead-prioritization/preview` ·
`GET /lead-scoring-rules` · `POST /lead-scoring-rules` · `POST /lead-scoring-rules/defaults` ·
`PATCH|DELETE /lead-scoring-rules/:ruleId` · `POST /lead-score-events` ·
`POST /lead-score-history/:leadId/recalculate` · `GET /lead-score-history/:leadId` ·
`GET /lead-assignment-audits/:leadId` · `GET /lead-routing-rules` · `POST /lead-routing-rules` ·
`PATCH|DELETE /lead-routing-rules/:ruleId` · `POST /lead-routing-rules/route/:leadId`

**Data** — `lead_scoring_rules`, `lead_score_events`, `lead_score_history`,
`lead_routing_rules`, `lead_assignment_audits`

---

# WhatsApp CRM ★

A complete WhatsApp Business workspace on the Meta Cloud API — nine screens and nine permission
modules, so a company can grant WhatsApp access independently of the rest of the CRM.

Screen paths in full: `/dashboard/whatsapp-crm`, `/dashboard/whatsapp-crm/integrations`,
`/dashboard/whatsapp-crm/inbox`, `/dashboard/whatsapp-crm/contacts`,
`/dashboard/whatsapp-crm/campaigns`, `/dashboard/whatsapp-crm/templates`,
`/dashboard/whatsapp-crm/flow-builder`, `/dashboard/whatsapp-crm/flow-builder/new`,
`/dashboard/whatsapp-crm/analytics`, `/dashboard/whatsapp-crm/settings`.

## 19. WhatsApp Dashboard — `whatsapp-crm`

- Connected accounts overview
- Messages sent today
- Active conversation count
- Recent webhook events
- Recent activity feed

`GET /whatsapp` · `GET /whatsapp/dashboard/stats` · `GET /whatsapp/dashboard/connections` ·
`GET /whatsapp/dashboard/recent-events` · `GET /whatsapp/dashboard/recent-activity`

## 20. WhatsApp Integrations — `whatsapp-integrations`

- **Meta Embedded Signup** connection flow with token exchange
- Multiple WhatsApp workspaces per company — WABA id, phone number id, webhook key
- Phone-number mappings
- Webhook verification and a readiness test
- Sync configuration from Meta
- Onboarding status endpoint
- **Pricing**: conversation rate cards, rate-card import, and a cost estimate endpoint

`GET /whatsapp/onboarding/status` · `POST /whatsapp/onboarding/embedded/exchange` (admin) ·
`GET|POST /whatsapp-workspaces` · `PATCH|DELETE /whatsapp-workspaces/:id` (admin) ·
`POST /whatsapp/workspaces/:id/sync-meta` (admin) ·
`POST /whatsapp/workspaces/:id/test-readiness` (admin) ·
`GET /whatsapp/pricing/rates` · `POST /whatsapp/pricing/estimate` ·
`POST /whatsapp/pricing/import-rate-card` (admin)

## 21. WhatsApp Inbox — `whatsapp-inbox`

- Unified conversation inbox with **realtime updates**
- Message thread per conversation
- Send text, media, approved template, and interactive messages *(admin)*
- Typing indicator and read receipts
- Internal notes on a conversation, with delete
- Conversation tags — create, rename, delete *(admin)*
- Attachment upload and content retrieval
- 24-hour session window tracking, with template-only enforcement outside it
- Per-message state lookup

`GET /whatsapp/realtime` · `GET /whatsapp/inbox` · `GET /whatsapp/inbox/:id` ·
`GET /whatsapp/inbox/:id/messages` · `PATCH /whatsapp/inbox/:id` (admin) ·
`POST /whatsapp/inbox/:id/read` · `POST /whatsapp/inbox/:id/typing` ·
`POST /whatsapp/inbox/:id/messages/text|template|media|interactive` (admin, rate-limited) ·
`GET|POST /whatsapp/inbox/:id/notes` · `DELETE /whatsapp/inbox/notes/:noteId` ·
`GET|POST|PATCH|DELETE /whatsapp/tags…` · `POST /whatsapp/attachments` (admin) ·
`GET /whatsapp/attachments/:id/content` · `POST /whatsapp/messages` (admin) ·
`GET /whatsapp/messages/:messageId` · `GET /whatsapp/conversations/:id/session` ·
`POST /whatsapp/media` (admin)

## 22. WhatsApp Contacts — `whatsapp-contacts`

- Contacts synced from business conversations
- Manual contact creation and bulk import *(admin)*
- Tag management per contact handle *(admin)*
- CSV export

`GET /whatsapp/contacts` · `POST /whatsapp/contacts` (admin) ·
`POST /whatsapp/contacts/bulk-import` (admin) · `GET /whatsapp/contacts/export` ·
`PUT /whatsapp/contacts/:contactHandle/tags` (admin)

## 23. WhatsApp Campaigns — `whatsapp-campaigns`

- Template broadcast campaigns using Meta-approved templates
- Audience building: add contacts directly, or **build from a segment**
- Start / pause / cancel / duplicate *(admin)*
- Scheduling, including recurring cron and an end date
- Per-campaign analytics and a send log
- Cost tracking per message

`GET /whatsapp/campaigns` · `GET /whatsapp/campaigns/:id` · `POST /whatsapp/campaigns` (admin) ·
`PATCH|DELETE /whatsapp/campaigns/:id` (admin) · `GET /whatsapp/campaigns/:id/audience` ·
`POST /whatsapp/campaigns/:id/audience` (admin) ·
`POST /whatsapp/campaigns/:id/audience/segment` (admin) ·
`POST /whatsapp/campaigns/:id/start|pause|cancel|duplicate` (admin) ·
`GET /whatsapp/campaigns/:id/analytics` · `GET /whatsapp/campaigns/:id/logs`

## 24. WhatsApp Templates — `whatsapp-templates`

- Manage Meta message templates
- Status tracking: draft, approved, rejected, paused
- Submit a template to Meta for approval, and refresh its status
- Sync the whole template list from Meta
- Test-send a template

`GET /whatsapp-templates` · `POST /whatsapp-templates` (admin) ·
`PATCH /whatsapp-templates/:id` (admin) · `POST /whatsapp-templates/sync` (admin) ·
`POST /whatsapp-templates/:id/submit` (admin) · `POST /whatsapp-templates/:id/refresh` (admin) ·
`DELETE /whatsapp-templates/:id` (admin) · `POST /whatsapp/templates/test-send` (admin)

## 25. WhatsApp Flow Builder — `whatsapp-flow-builder`

- **Keyword triggers** — an inbound keyword starts a chatbot flow
- **Automation rules** for conversations
- Flow analytics, rolled up daily
- Shares the Chatbot Flows canvas and engine

`GET /whatsapp/keyword-triggers` · `POST|PATCH|DELETE /whatsapp/keyword-triggers…` (admin) ·
`GET /whatsapp/automation-rules` · `POST|PATCH|DELETE /whatsapp/automation-rules…` (admin) ·
`GET /whatsapp/flow-analytics`

## 26. WhatsApp Analytics — `whatsapp-analytics`

- Delivery, read, reply and cost reporting across all workspaces
- Daily analytics snapshots
- Flow-level analytics

`GET /whatsapp/analytics` · `GET /whatsapp/flow-analytics`

## 27. WhatsApp Settings — `whatsapp-settings`

- Module-level settings, routing rules and realtime configuration

`GET /whatsapp/settings` · `PATCH /whatsapp/settings` (admin)

**WhatsApp data** — `whatsapp_workspaces`, `whatsapp_phone_mappings`, `whatsapp_templates`,
`whatsapp_webhook_events`, `whatsapp_sessions`, `whatsapp_campaigns`,
`whatsapp_campaign_contacts`, `whatsapp_campaign_logs`, `whatsapp_analytics_snapshots`,
`whatsapp_outbox`, `whatsapp_message_links`, `whatsapp_message_events`,
`whatsapp_pricing_rate_cards`, `whatsapp_message_costs`, `whatsapp_media_assets`,
`whatsapp_contact_profiles`, `whatsapp_keyword_triggers`, `whatsapp_automation_rules`,
`whatsapp_flow_analytics_daily`, `whatsapp_crm_settings`, `message_attachments`,
`message_status_logs`

---

# Users & Access

## 28. Meetings & Booking Pages ★

**Purpose** — Schedule instant meetings, manage booking links, and track public bookings.

**Features**
- Manual meetings with timezone-aware scheduling and invite details
- **Meeting types** — public booking links with their own slug
- Per-type **availability** rules and **breaks**
- Host selection, with a host options endpoint
- Public booking pages at `/meeting/[meetingType]/[host]` showing live free slots
- Public **reschedule** via a booking token
- Attendees, and email invitations on booking
- Meeting source tracking: manual, public link, internal
- Status: scheduled, cancelled, completed, no-show

**Screens** — `/dashboard/meetings`, `/dashboard/meetings/new`,
public `/meeting/[meetingType]/[host]`, `/meeting/bookings/[token]`

**API** — authenticated `module:meetings`; booking endpoints public and rate-limited
`GET|POST /meetings` · `PATCH|DELETE /meetings/:id` · `GET|POST /meetings/types` ·
`GET|PATCH|DELETE /meetings/types/:id` · `GET|PUT /meetings/types/:id/availability` ·
`GET /meetings/hosts/options` ·
`GET /public/meetings/:typeSlug/:hostSlug` · `GET /public/meetings/:typeSlug/:hostSlug/slots` ·
`POST /public/meetings/:typeSlug/:hostSlug/book` · `GET /public/meetings/bookings/:token` ·
`POST /public/meetings/bookings/:token/reschedule`

**Data** — `meetings`, `meeting_types`, `meeting_type_availability`, `meeting_type_breaks`,
`meeting_attendees`, `meeting_profiles`

---

## 29. Team & Users — `teams`

**Purpose** — Manage workspace members, roles and invites.

**Features**
- Member list with role badges
- Member detail: profile, assigned leads, activity history
- Change a member's role or custom role
- Deactivate / remove a member
- Invite by email, with role and custom role pre-selected
- Invite list, resend, revoke
- Invite lookup by token for the signup page
- **★** Referral links with attribution tracking *(admin)*
- **★** Team member audit log of access changes
- Seat limit enforced from the subscription plan

**Screens** — `/dashboard/team`, `/dashboard/team/[id]`, `/dashboard/invite`

**API** — `module:teams`
`GET /users` · `GET /users/current-company` · `GET /users/memberships/:id` ·
`GET /users/memberships/:id/activity` · `GET /users/memberships/:id/assigned-leads` ·
`PATCH /users/memberships/:id` · `DELETE /users/memberships/:id` ·
`POST /auth/invite` · `GET /auth/invites` · `POST /auth/invites/:id/resend` ·
`DELETE /auth/invites/:id` · `GET /auth/invite/:token` *(public)* · `POST /auth/accept-invite` ·
`POST|GET /auth/referrals` (admin)

**Data** — `company_memberships`, `company_invites`, `team_member_audits`, `referral_codes`,
`referral_attributions`, `profiles`

---

## 30. Company Roles — `teams`

**Purpose** — Define custom roles that restrict a member to a chosen subset of modules.

**Features**
- Create a named custom role with any subset of the 27 module keys
- Edit the module list on a role
- Delete a role
- Assign a role to a membership
- The **"Partner"** role is created and maintained automatically for partner users

**Screens** — inside `/dashboard/team` and `/dashboard/settings`

**API** — `module:teams`, base `/companies/current/roles`
`GET /` · `POST /` · `PATCH /:roleId` · `DELETE /:roleId`

**Data** — `company_custom_roles`

---

## 31. Partners

**Purpose** — Manage partner companies that can receive assigned leads and deals.

**Features**
- Partner companies with status: active / inactive
- Partner users attached to a partner company
- **Access levels**: restricted, standard, manager
- Assign leads and deals to a partner
- Partner performance reporting
- Partner-side dashboard — their own view of assigned work
- Multi-company partner access, with a company picker
- A partner user can remove themselves from a company
- Automatic, self-healing provisioning of the partner membership and role

**Screens** — `/dashboard/partners`, `/dashboard/partners/[partnerId]`,
`/dashboard/company` *(partner side)*

**API**
| Route | Access |
|---|---|
| `GET /partners` · `GET /partners/users` · `GET /partners/:id` | `module:partners` |
| `POST /partners` · `POST /partners/users` | `module:partners` |
| `PATCH /partners/:id` · `PATCH /partners/users/:id` | `module:partners` |
| `DELETE /partners/:id` · `DELETE /partners/users/:id` | `module:partners` |
| `GET /partners/me/companies` · `GET /partners/me/dashboard` | partner user, auth |
| `DELETE /partners/me/companies/:companyId` | partner user, auth |

**Data** — `partner_companies`, `partner_users`, `external_invites`, `company_custom_roles`

---

## 32. Settings — `settings` / `integrations`

**Purpose** — Operator security, company profile, branches and team access for the active
workspace.

**Features**
- **Pipeline settings** — multiple pipelines, each with its own ordered stages, and a default
- **Lead sources** — company-defined list; website, referral, walk-in and campaign are seeded
- **Custom fields** — per entity (lead / customer / deal), typed text, number, date or select, with options and a required flag
- **Tags** — company tag library with colours
- **Notification rules** — email alerts, task reminders, overdue digest, deal stage alerts, campaign alerts
- Company preferences, business hours and branding
- **★** Runtime readiness check — is the workspace correctly configured to actually send
- **★** Integration hub — one view of every integration's connection state
- **★** CRM form suggestions
- Outreach agent configuration

**Screens** — `/dashboard/settings`

**API**
`GET /settings` · `GET|PATCH /settings/pipelines` · `GET|PATCH /settings/lead-sources` ·
`GET|PATCH /settings/company-preferences` · `GET|PATCH /settings/custom-fields` ·
`GET|PATCH /settings/tags` · `GET|PATCH /settings/notification-rules` ·
`GET /settings/runtime-readiness` · `GET|PATCH /settings/outreach-agent` ·
`GET /settings/crm-form-suggestions` — `module:settings`
`GET|PATCH /settings/integrations` · `GET /settings/integration-hub` ·
`POST /settings/integrations/oauth/link` · `POST /settings/integrations/oauth/disconnect` —
`module:integrations`

**Data** — `company_settings`

---

# Add-ons & Platform

## 33. Integrations — `integrations`

**Purpose** — Configure supported integrations from one workspace.

**Features**
- **Email** — sender identity, OAuth provider link, event webhook
- **WhatsApp** — provider, business IDs, webhook verification
- **LinkedIn** — OAuth connection, lead sync and org posting settings
- **Documents** — intake email, storage path, auto-attach to records
- **Webhooks** — inbound and outbound endpoints with signing hints
- **Google / Gmail OAuth** — connect, list connected accounts, disconnect
- Credentials stored encrypted; the frontend never holds a provider secret

**Screens** — `/dashboard/integrations`, `/dashboard/integrations/email`,
`/dashboard/integrations/whatsapp`, `/dashboard/integrations/linkedin`,
`/dashboard/integrations/documents`, `/dashboard/integrations/webhooks`

**API** — `GET|PATCH /settings/integrations`, `GET /settings/integration-hub`,
`POST /settings/integrations/oauth/link`, `POST /settings/integrations/oauth/disconnect`,
`GET /google/connect`, `GET /google/callback` *(public)*, `GET /google/accounts`,
`DELETE /google/accounts/:id`

**Data** — `company_settings.integrations`, `connected_email_accounts`, `email_accounts`,
`social_accounts`, `whatsapp_workspaces`

---

## 34. Super Admin — platform

**Purpose** — Cross-tenant workspace oversight for company inventory, subscription plans and
platform administration.

**Features**
- Platform summary: total companies, active plans, super-admin count
- Company inventory across every tenant, with plan, seat limit, price and active member count
- Change any company's subscription plan
- Gated by an `is_active` row in `super_admins`, checked on every request

**Screens** — `/dashboard/super-admin`

**API** — `GET /admin/summary`, `GET /admin/companies` — whole module `requireAuth` +
`requireSuperAdmin`; plus `PATCH /companies/:companyId/plan`

**Data** — `super_admins`, `companies`, `company_plans`

---

## 35. Public Runtime — no authentication

**Purpose** — Everything the outside world touches, under `/api/v1/public`.

**Features**
- Hosted form rendering and submission, rate-limited, CAPTCHA-aware
- Public meeting pages, live slot lookup, booking and reschedule by token
- Email open pixel and click-redirect tracking
- Email reply and Resend delivery webhooks
- WhatsApp webhook verification (GET challenge) and event intake (POST), per workspace webhook key
- Signature verification, replay guards and per-policy rate limits on every endpoint

**Screens** — `/forms/[slug]`, `/meeting/[meetingType]/[host]`, `/meeting/bookings/[token]`

**API** — `GET /public/forms/:slug` · `POST /public/forms/:slug/submit` ·
`GET /public/meetings/:typeSlug/:hostSlug` · `…/slots` · `POST …/book` ·
`GET /public/meetings/bookings/:token` · `POST …/reschedule` ·
`GET /public/email/open/:token` · `GET /public/email/click/:token` ·
`POST /public/email/reply-webhook` · `POST /public/email/resend/webhook` ·
`GET|POST /public/whatsapp/webhook` · `GET|POST /public/whatsapp/webhook/:webhookKey`

**Data** — `forms`, `form_responses`, `meetings`, `email_tracking_events`,
`whatsapp_webhook_events`, `webhook_replay_guards`, `request_rate_limits`

---

## 36. Authentication & Security ★

**Purpose** — Identity, sessions and platform hardening.

**Features**
- Email + password registration and login via Supabase
- Email verification, with resend
- Forgot password, reset password, change password
- **MFA** — list factors, enroll, verify enrollment, unenroll
- Google OAuth sign-in
- Supabase session exchange for a backend token pair
- Access + refresh token rotation, server-side `auth_sessions` with revocation
- Per-policy rate limiting on sensitive routes, body-size limits
- Security audit log, including tenant isolation violations
- Webhook replay guards
- `AUTH_DEBUG_LOGS` switch for diagnosing auth in non-production

**Screens** — `/auth/login`, `/auth/register`, `/auth/forgot-password`,
`/auth/reset-password`, `/auth/callback`

**API** — `POST /auth/register|login|logout|refresh` · `POST /auth/forgot-password` ·
`POST /auth/resend-verification` · `POST /auth/reset-password` · `POST /auth/change-password` ·
`POST /auth/mfa/factors|enroll|verify-enrollment|unenroll` ·
`POST /auth/exchange-supabase` · `GET /auth/google/url` · `GET /auth/me` · `POST /auth/onboarding`

**Data** — `auth_sessions`, `auth_refresh_tokens`, `security_audit_logs`,
`request_rate_limits`, `webhook_replay_guards`, `super_admins`, `profiles`

---

## 37. Static pages

Marketing and legal routes outside the dashboard: `/login`, `/register`, `/forgot-password`,
`/reset-password`, `/onboarding`, `/privacy-policy`, `/terms-and-condition`, and a `[...slug]`
catch-all.

> `/privay-policy` also resolves — a one-line re-export aliasing the misspelled URL to the same
> page. See [05-gap-analysis.md](05-gap-analysis.md).

---

## 38. Feedback ★

**Purpose** — In-app bug reporting from any workspace.

**Features** — submit a bug report with workspace context.

**API** — `POST /feedback/bug-report` — tenant-guarded, any role.

---

**Next:** [03 — Roles and Permissions](03-roles-and-permissions.md)
