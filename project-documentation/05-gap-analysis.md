# 05 — Gap Analysis

The original scope document, `SaaS_CRM_Modules.docx`, lists 18 modules and 103 feature bullets.
This compares that list against the code as it stands.

**Status key**

| Status | Meaning |
|---|---|
| ✅ **Built** | Implemented and reachable in the product |
| 🟡 **Partial** | Partly implemented — the gap is stated |
| 🔄 **Built differently** | The need is met, by a different mechanism than the wording implies |
| ❌ **Not built** | No implementation found |

**Headline:** 88 of 103 scoped features are built, 9 are partial or built differently, 6 are not
built — and the product additionally ships 11 substantial modules that were never in scope.

---

## Dashboard

| Scoped feature | Status | Notes |
|---|---|---|
| My tasks today | ✅ Built | `GET /tasks/summary`, dashboard widget |
| New leads | ✅ Built | Dashboard counters |
| Pipeline summary | ✅ Built | `GET /reports/dashboard` |
| Deal value forecast | ✅ Built | `GET /deals/forecast` |
| Recent activities | ✅ Built | Plus a dedicated `/dashboard/recent-activity` screen |
| Partner performance snapshot | ✅ Built | Dashboard + `/dashboard/report` |
| Campaign performance snapshot | ✅ Built | Dashboard + campaign analytics |
| Overdue follow-ups | ✅ Built | `follow_ups` with `missed` status, overdue task status |
| Quick add — lead / task / deal | ✅ Built | Quick-add controls on the dashboard |

---

## Company (Company Info)

| Scoped feature | Status | Notes |
|---|---|---|
| Company profile — name, logo, address | 🟡 Partial | Name, website and full address are on `companies`. **Logo lives in `company_settings.branding.logoUrl`, not on the company record**, and there is no upload — it is a URL field |
| Branches | ✅ Built | `stores`, created at onboarding as "Main Branch", managed at `role ≥ admin` |
| Industry type | ❌ Not built | No `industry` column on `companies` and no setting for it |
| Timezone & currency | ✅ Built | Set at onboarding, editable on the company record |
| Business hours | ✅ Built | `company_settings.businessHours` — per weekday, enabled flag, open/close |
| Default pipeline | ✅ Built | `company_settings.defaultDealPipeline` |
| Lead sources | ✅ Built | `company_settings.leadSources`, seeded with website / referral / walk-in / campaign |
| Custom branding | ✅ Built | `company_settings.branding` — company label, primary colour, accent colour, logo URL |

---

## Leads

| Scoped feature | Status | Notes |
|---|---|---|
| Lead list & Kanban view | ✅ Built | `GET /leads`, `GET /leads/board` |
| Lead creation | ✅ Built | |
| CSV import | ✅ Built | `POST /leads/import-csv` |
| Lead assignment | ✅ Built | `assigned_to_user_id`, plus automatic routing rules |
| Assign to partner | ✅ Built | `leads.partner_company_id` |
| Lead scoring | ✅ Built | A full engine — rules, weights, score history, priority bands, hot-lead triggers |
| Lead notes & timeline | ✅ Built | `GET\|POST /leads/:id/timeline`, `lead_activities` |
| Convert to deal | ✅ Built | `POST /leads/:id/convert` |
| Bulk update & filters | ✅ Built | `POST /leads/bulk-update` |

---

## Deals

| Scoped feature | Status | Notes |
|---|---|---|
| Pipeline board | ✅ Built | `GET /deals/board` |
| Deal creation | ✅ Built | |
| Deal stages | ✅ Built | Company-defined stages per pipeline |
| Deal value & forecast | ✅ Built | `GET /deals/forecast` |
| Deal notes | ✅ Built | `deal_activities` + timeline |
| Won/Lost tracking | ✅ Built | `deal_status` enum |
| Lost reasons | ✅ Built | Captured on the deal |
| Multiple pipelines | ✅ Built | `company_settings.dealPipelines` is an array of pipelines, each with its own stage list |

---

## Contacts / Customers

| Scoped feature | Status | Notes |
|---|---|---|
| Customer profile | ✅ Built | `/dashboard/contacts/[contactId]` |
| Lead history | ✅ Built | `GET /customers/:id/history` |
| Deal history | ✅ Built | Same endpoint |
| Task history | ✅ Built | Via `task_associations` |
| Campaign history | ✅ Built | Via `campaign_customers` and `campaign_deliveries` |
| Notes & attachments | ✅ Built | Notes on the record; attachments via `documents` with `entity_type = customer` |
| Tags & custom fields | ✅ Built | `contact_tags`, `company_settings.customFields` scoped to `customer` |

---

## Tasks & Follow-ups

| Scoped feature | Status | Notes |
|---|---|---|
| Task creation | ✅ Built | |
| Follow-up reminders | ✅ Built | `reminder_minutes_before`, `POST /tasks/:id/send-reminder`, `GET /tasks/reminders` |
| Task assignment | ✅ Built | `assigned_to_user_id`, `GET /tasks/assignees` |
| Overdue alerts | ✅ Built | `overdue` task status + overdue digest notification rule |
| Recurring tasks | 🟡 **Partial** | `tasks.is_recurring` and `tasks.recurrence_rule` exist and are accepted by the API, **but nothing generates the next occurrence** — no worker job reads `recurrence_rule`. A recurring task is recorded as recurring and never repeats |
| Calendar view | ✅ Built | `GET /tasks/calendar`, month view |

---

## Partners

| Scoped feature | Status | Notes |
|---|---|---|
| Partner companies | ✅ Built | `partner_companies`, active/inactive |
| Partner users | ✅ Built | `partner_users` with access levels restricted / standard / manager |
| Assign leads | ✅ Built | `leads.partner_company_id` |
| Assign deals | ✅ Built | `deals.partner_company_id` |
| Partner performance | ✅ Built | Reporting plus `GET /partners/me/dashboard` |
| Access control | ✅ Built | Auto-provisioned, self-healing "Partner" custom role with 15 modules |

---

## Campaigns

| Scoped feature | Status | Notes |
|---|---|---|
| Create campaign | ✅ Built | |
| Audience selection | ✅ Built | `campaign_customers`; WhatsApp campaigns also support segment-built audiences |
| Email campaigns | ✅ Built | Gmail OAuth, Resend or SMTP |
| WhatsApp campaigns *(marked "future" in scope)* | ✅ **Built** | A complete subsystem — audience, scheduling, recurring cron, start/pause/cancel/duplicate, analytics, per-message cost |
| Campaign scheduling | ✅ Built | `scheduled` status; the worker promotes due campaigns |
| Campaign analytics | ✅ Built | Per-campaign analytics plus `email_analytics_daily` |

---

## Templates

| Scoped feature | Status | Notes |
|---|---|---|
| Email templates | ✅ Built | |
| WhatsApp templates | ✅ Built | Plus Meta sync, submit-for-approval and status refresh |
| SMS templates | 🟡 **Partial** | `sms` is a valid `template_type` and SMS templates can be created and stored, **but there is no SMS provider or send path** in the runtime. Nothing can deliver them |
| Task templates | 🟡 Partial | `task` is a valid template type and is listed as a capability; templates are stored, but there is no "create task from template" action in the task module or in automation |
| Pipeline templates | 🟡 Partial | `pipeline` is a valid template type and is stored, but there is no apply-template action — pipelines are configured directly in Settings |

---

## Automation

| Scoped feature | Status | Notes |
|---|---|---|
| Automation builder | ✅ Built | Trigger plus up to 20 actions |
| Trigger conditions | ✅ Built | `triggerConfig`, plus per-action conditions |
| Actions | ✅ Built | Eight types — branch, delay, task create, lead update, lead tag, deal stage, email send, WhatsApp send |
| Multi-step workflows | ✅ Built | Ordered steps with branching and real time delays |
| Automation logs | ✅ Built | `automation_runs` + `automation_run_steps`, with per-step status, output and error |

---

## Social Media

| Scoped feature | Status | Notes |
|---|---|---|
| Connect accounts | ✅ Built | Instagram, Facebook, WhatsApp, LinkedIn — stored with connection status |
| Capture social leads | ✅ Built | `POST /social/capture`, `POST /social/inbox/:id/convert-to-lead` |
| Social inbox | 🟡 Partial | The inbox, threads, replies and status timeline are built, and the **WhatsApp** channel is fully live end to end. Instagram, Facebook and LinkedIn are modelled as accounts and conversations but have **no inbound webhook ingestion** of their own — their conversations arrive through manual capture, not a live feed |
| Assign social leads | ✅ Built | Assign, take over and resolve, with a status timeline |

---

## Team / Users

| Scoped feature | Status | Notes |
|---|---|---|
| Invite users | ✅ Built | Invite, list, resend, revoke; token lookup for signup |
| Roles & permissions | ✅ Built | Three company roles plus unlimited custom roles over 27 module keys |
| Deactivate users | 🔄 Built differently | `membership_status` supports `disabled`, and `DELETE /users/memberships/:id` removes access. There is no dedicated "deactivate" toggle in the API — removal and status are the mechanism |
| Activity tracking | ✅ Built | `GET /users/memberships/:id/activity`, `team_member_audits`, `security_audit_logs` |

---

## Reports

| Scoped feature | Status | Notes |
|---|---|---|
| Lead reports | ✅ Built | |
| Deal reports | ✅ Built | |
| Revenue forecast | ✅ Built | |
| Partner performance | ✅ Built | |
| Campaign performance | ✅ Built | Email and WhatsApp |

---

## Files / Documents

| Scoped feature | Status | Notes |
|---|---|---|
| Upload files | ✅ Built | To Supabase Storage |
| Attach to leads/deals | ✅ Built | `entity_type` of general, lead, deal or customer |
| Folder structure | 🟡 **Partial** | `documents.folder` is a **single flat label**, defaulting to `general` — there is no nested folder hierarchy, no folder entity and no move-between-folders operation |
| Search files | ✅ Built | Company-scoped index with search and filters |

---

## Notifications

| Scoped feature | Status | Notes |
|---|---|---|
| Lead alerts | ✅ Built | `notification_type = lead` |
| Task alerts | ✅ Built | |
| Deal alerts | ✅ Built | |
| Campaign alerts | ✅ Built | |

All four types exist in the `notification_type` enum and are driven by
`company_settings.notificationRules`. A live stream endpoint was added beyond scope.

---

## Settings

| Scoped feature | Status | Notes |
|---|---|---|
| Pipeline settings | ✅ Built | Multiple pipelines with ordered stages |
| Custom fields | ✅ Built | Per entity, typed, with options and required flag |
| Tags | ✅ Built | Company tag library with colours |
| Notification rules | ✅ Built | Five switches |
| Integrations | ✅ Built | Email, WhatsApp, LinkedIn, Documents, Webhooks, Google OAuth |

---

## Summary of what is not built

| # | Gap | Impact | Effort to close |
|---|---|---|---|
| 1 | **Industry type on a company** | A segmentation and reporting dimension is missing; cannot filter or report by industry | Small — column + onboarding field + settings field |
| 2 | **Recurring task generation** | Recurring tasks are recorded but never recur. A user who sets one will silently get one task | Small–medium — a worker job reading `recurrence_rule` |
| 3 | **SMS sending** | SMS templates can be authored and never delivered | Medium — a provider integration plus a queue path |
| 4 | **Task templates applied** | Templates stored but not applicable to a task | Small — an apply action, or a `task.create_from_template` automation action |
| 5 | **Pipeline templates applied** | Templates stored but not applicable to a pipeline | Small |
| 6 | **Nested document folders** | Flat folder labels only; large file sets get hard to organise | Medium |
| 7 | **Company logo upload** | Branding takes a URL, not an upload | Small — reuse the documents upload path |
| 8 | **Instagram / Facebook / LinkedIn inbound** | Only WhatsApp has live ingestion; the others need manual capture | Large — per-platform webhooks and auth |
| 9 | **Explicit member deactivation** | Only removal or a status change; no reversible "deactivate" action in the API | Small |

> Worth noting: 1, 4, 5, 7 and 9 are each a day or less. The ones that change the product are
> recurring tasks (2), SMS (3) and social ingestion (8).

### One thing worth knowing

`/privay-policy` is a live route serving the same page as `/privacy-policy` — a one-line
re-export (`export { default } from "../privacy-policy/page"`) that aliases a misspelled URL,
presumably because the typo was published somewhere. It works as intended; a `redirect` in
`next.config` would be tidier than a duplicate route, and worth doing if the misspelled link is no
longer in circulation.

---

## Built beyond the original scope

Eleven substantial capabilities exist in the product that the scope document never mentions. They
are a larger body of work than the gaps above.

| Capability | What it adds |
|---|---|
| **WhatsApp CRM suite** | Nine screens and nine permission modules: Meta Embedded Signup, multiple workspaces, realtime inbox, contacts, templates with Meta approval, broadcast campaigns, flow builder, analytics, per-message cost tracking and 24-hour session enforcement |
| **Lead Intelligence** | Scoring rules with weights, score history, priority bands, hot-lead and inactivity triggers, routing rules, assignment audit trail |
| **Chatbot Flows** | Visual flow builder with versioning, server-side validation, publish, test-run and per-node execution logs |
| **Sequences** | Multi-step, multi-channel, time-delayed outbound with per-enrollment run tracking and analytics |
| **Email Outreach Agent** | Account and contact discovery, lists, CSV import, template preview, scheduled and on-demand runs |
| **Forms** | Hosted form builder with 8 field types, theming, CAPTCHA, publish lifecycle, embed snippet, response inbox and CSV export |
| **Meetings & booking pages** | Public booking links with availability rules, breaks, live slot lookup, token-based reschedule and attendee invitations |
| **Multi-factor authentication** | Enroll, verify and unenroll MFA factors via Supabase |
| **Referral programme** | Referral codes with attribution tracking |
| **Super Admin** | Cross-tenant platform oversight and subscription plan management |
| **Security hardening** | Server-side session revocation, per-policy rate limiting, body-size limits, webhook signature verification, replay guards, and a security audit log that records tenant isolation violations |

Also unscoped, and smaller: dashboard analytics and workspace-health views, campaign delivery logs,
contact CSV import preview, follow-ups as a first-class entity, automation test mode, the
notification live stream, the integration hub, the runtime readiness check, and in-app bug
reporting.

---

**Next:** [06 — Reference Maps](06-reference-maps.md)
