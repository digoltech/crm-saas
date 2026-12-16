# 06 — Reference Maps

Engineering appendix. The complete API surface with its guards, the database inventory by domain,
and every status enum as a state list. Generated from the code so it can be regenerated when the
code moves.

**Contents**

1. [Guard notation](#1-guard-notation)
2. [Complete route table](#2-complete-route-table)
3. [Database inventory by domain](#3-database-inventory-by-domain)
4. [Status enums — the state machines](#4-status-enums--the-state-machines)
5. [Environment variables that change behaviour](#5-environment-variables-that-change-behaviour)

---

## 1. Guard notation

| Notation | Middleware | Meaning |
|---|---|---|
| `auth` | `requireAuth` | Valid access token + active `auth_sessions` row |
| `tenant` | `requireTenant` | Active membership for `x-company-id`; branch validated |
| `module:<key>` | `requireModuleAccess` | Module key required when a custom role is attached |
| `anyModule:a,b` | `requireAnyModuleAccess` | Any one of these module keys |
| `role>=admin` | `requireRole` | Company role rank ≥ admin (`owner` 3, `admin` 2, `member` 1) |
| `super admin` | `requireSuperAdmin` | Active `super_admins` row |
| `rate:<policy>` | `rateLimit` | Per-policy rate limit — `authSensitive`, `adminSensitive`, `sendMessage`, `tenantWrite`, `publicFormSubmit`, `publicWebhookStrict` |
| `—` | | No guard beyond the module-wide ones |

Guards listed under **Module-wide guards** apply to every route in that module; the per-route
column lists only what is added on top. All paths are relative to the module base path.

**384 routes across 32 modules**, all mounted under `/api/v1`.

---

## 2. Complete route table

### `admin` — 2 routes

**Base path:** `/api/v1/admin`  
**Module-wide guards:** `auth` · `super admin`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/summary` | — |
| `GET` | `/companies` | — |

### `auth` — 24 routes

**Base path:** `/api/v1/auth`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/google/url` | — |
| `POST` | `/register` | `rate:authSensitive` |
| `POST` | `/login` | `rate:authSensitive` |
| `POST` | `/exchange-supabase` | `rate:authSensitive` |
| `POST` | `/forgot-password` | `rate:authSensitive` |
| `POST` | `/resend-verification` | — |
| `POST` | `/reset-password` | `rate:authSensitive` |
| `POST` | `/change-password` | `auth` · `rate:authSensitive` |
| `POST` | `/mfa/factors` | `auth` |
| `POST` | `/mfa/enroll` | `auth` |
| `POST` | `/mfa/verify-enrollment` | `auth` |
| `POST` | `/mfa/unenroll` | `auth` |
| `POST` | `/refresh` | `rate:authSensitive` |
| `POST` | `/logout` | — |
| `GET` | `/me` | `auth` |
| `POST` | `/onboarding` | `auth` |
| `POST` | `/invite` | `module:teams` · `auth` · `tenant` |
| `GET` | `/invites` | `module:teams` · `auth` · `tenant` |
| `POST` | `/invites/:inviteId/resend` | `module:teams` · `auth` · `tenant` |
| `DELETE` | `/invites/:inviteId` | `module:teams` · `auth` · `tenant` |
| `GET` | `/invite/:token` | — |
| `POST` | `/accept-invite` | `auth` |
| `POST` | `/referrals` | `role>=admin` · `module:teams` · `auth` · `tenant` |
| `GET` | `/referrals` | `role>=admin` · `module:teams` · `auth` · `tenant` |

### `automation` — 9 routes

**Base path:** `/api/v1/automation`  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/list` | — |
| `GET` | `/runs` | — |
| `GET` | `/runs/:runId` | — |
| `POST` | `/runs/:runId/cancel` | `role>=admin` |
| `POST` | `/` | `role>=admin` |
| `PATCH` | `/:automationId` | `role>=admin` |
| `POST` | `/:automationId/test-run` | `role>=admin` |
| `DELETE` | `/:automationId` | `role>=admin` |

### `campaigns` — 14 routes

**Base path:** `/api/v1/campaigns`  
**Module-wide guards:** `auth` · `tenant` · `module:campaigns`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/list` | — |
| `GET` | `/email-accounts` | — |
| `GET` | `/delivery-log` | — |
| `POST` | `/email-accounts` | `rate:adminSensitive` |
| `POST` | `/email-accounts/:accountId/set-default` | `rate:adminSensitive` |
| `DELETE` | `/email-accounts/:accountId` | — |
| `POST` | `/test-email` | `rate:sendMessage` |
| `POST` | `/` | `rate:adminSensitive` |
| `POST` | `/:campaignId/launch` | `rate:adminSensitive` |
| `PATCH` | `/:campaignId` | `rate:adminSensitive` |
| `DELETE` | `/:campaignId` | — |
| `POST` | `/:campaignId/restore` | — |
| `DELETE` | `/:campaignId/permanent` | — |

### `chatbot-flows` — 12 routes

**Base path:** `/api/v1/chatbot-flows`  
**Module-wide guards:** `auth` · `tenant` · `anyModule:automation,whatsapp-flow-builder` · `role>=admin`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/list` | — |
| `POST` | `/` | — |
| `GET` | `/executions/:executionId` | — |
| `GET` | `/:flowId` | — |
| `PATCH` | `/:flowId` | — |
| `DELETE` | `/:flowId` | — |
| `POST` | `/:flowId/versions` | — |
| `GET` | `/:flowId/versions` | — |
| `POST` | `/:flowId/publish` | — |
| `POST` | `/:flowId/test-run` | `rate:sendMessage` |
| `GET` | `/:flowId/executions` | — |

### `companies` — 11 routes

**Base path:** `/api/v1/companies`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/external-invite/:token` | — |
| `GET` | `/current` | `auth` · `tenant` |
| `GET` | `/current/plan` | `auth` · `tenant` |
| `PATCH` | `/current` | `role>=admin` · `auth` · `tenant` |
| `POST` | `/external-invites` | `auth` · `tenant` |
| `PATCH` | `/external-invites/:externalInviteId` | `auth` · `tenant` |
| `DELETE` | `/external-invites/:externalInviteId` | `auth` · `tenant` |
| `POST` | `/stores` | `role>=admin` · `auth` · `tenant` |
| `PATCH` | `/stores/:storeId` | `role>=admin` · `auth` · `tenant` |
| `PATCH` | `/:companyId/plan` | `super admin` · `auth` |

### `company-roles` — 4 routes

**Base path:** `/api/v1/companies/current/roles`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | `module:teams` · `auth` · `tenant` |
| `POST` | `/` | `module:teams` · `auth` · `tenant` |
| `PATCH` | `/:roleId` | `module:teams` · `auth` · `tenant` |
| `DELETE` | `/:roleId` | `module:teams` · `auth` · `tenant` |

### `customers` — 12 routes

**Base path:** `/api/v1/customers`  
**Module-wide guards:** `auth` · `tenant` · `module:contacts`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/:customerId/history` | — |
| `POST` | `/` | — |
| `POST` | `/import-csv` | — |
| `POST` | `/import-preview` | — |
| `POST` | `/import` | — |
| `PATCH` | `/:customerId` | — |
| `DELETE` | `/:customerId` | — |
| `POST` | `/:customerId/restore` | — |
| `DELETE` | `/:customerId/permanent` | — |
| `POST` | `/:customerId/convert-to-lead` | — |
| `POST` | `/:customerId/convert-to-deal` | — |

### `deals` — 11 routes

**Base path:** `/api/v1/deals`  
**Module-wide guards:** `auth` · `tenant` · `module:deals`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/board` | — |
| `GET` | `/forecast` | — |
| `GET` | `/:dealId/history` | — |
| `POST` | `/` | — |
| `POST` | `/bulk-update` | — |
| `PATCH` | `/:dealId` | — |
| `GET` | `/:dealId/timeline` | — |
| `POST` | `/:dealId/timeline` | — |
| `DELETE` | `/:dealId` | — |
| `POST` | `/:dealId/convert-to-lead` | — |

### `documents` — 10 routes

**Base path:** `/api/v1/documents`  
**Module-wide guards:** `auth` · `tenant` · `module:documents`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/list` | — |
| `GET` | `/association-options` | — |
| `POST` | `/upload` | — |
| `POST` | `/bulk-delete` | — |
| `GET` | `/:documentId` | — |
| `PATCH` | `/:documentId` | — |
| `GET` | `/:documentId/open` | — |
| `GET` | `/:documentId/download` | — |
| `DELETE` | `/:documentId` | — |

### `feedback` — 1 routes

**Base path:** `/api/v1/feedback`  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `POST` | `/bug-report` | — |

### `forms` — 13 routes

**Base path:** `/api/v1/forms`  
**Module-wide guards:** `auth` · `tenant` · `module:forms`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `POST` | `/` | `rate:tenantWrite` |
| `GET` | `/:formId` | — |
| `PATCH` | `/:formId` | `rate:tenantWrite` |
| `POST` | `/:formId/publish` | `rate:tenantWrite` |
| `POST` | `/:formId/unpublish` | `rate:tenantWrite` |
| `POST` | `/:formId/archive` | `rate:tenantWrite` |
| `POST` | `/:formId/unarchive` | `rate:tenantWrite` |
| `DELETE` | `/:formId` | `rate:tenantWrite` |
| `POST` | `/:formId/restore` | `rate:tenantWrite` |
| `DELETE` | `/:formId/permanent` | `rate:tenantWrite` |
| `GET` | `/:formId/responses` | — |
| `GET` | `/:formId/export` | — |

### `google` — 4 routes

**Base path:** `/api/v1/google`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/connect` | `auth` · `rate:tenantWrite` |
| `GET` | `/callback` | — |
| `GET` | `/accounts` | `auth` |
| `DELETE` | `/accounts/:accountId` | `auth` · `rate:tenantWrite` |

### `lead-intelligence` — 17 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/lead-intelligence` | — |
| `GET` | `/lead-prioritization/summary` | — |
| `GET` | `/lead-prioritization/preview` | — |
| `GET` | `/lead-scoring-rules` | — |
| `POST` | `/lead-scoring-rules` | `role>=admin` |
| `POST` | `/lead-scoring-rules/defaults` | `role>=admin` |
| `PATCH` | `/lead-scoring-rules/:ruleId` | `role>=admin` |
| `DELETE` | `/lead-scoring-rules/:ruleId` | `role>=admin` |
| `POST` | `/lead-score-events` | `role>=admin` |
| `POST` | `/lead-score-history/:leadId/recalculate` | `role>=admin` |
| `GET` | `/lead-score-history/:leadId` | — |
| `GET` | `/lead-assignment-audits/:leadId` | — |
| `GET` | `/lead-routing-rules` | — |
| `POST` | `/lead-routing-rules` | `role>=admin` |
| `PATCH` | `/lead-routing-rules/:ruleId` | `role>=admin` |
| `DELETE` | `/lead-routing-rules/:ruleId` | `role>=admin` |
| `POST` | `/lead-routing-rules/route/:leadId` | `role>=admin` |

### `leads` — 13 routes

**Base path:** `/api/v1/leads`  
**Module-wide guards:** `auth` · `tenant` · `module:leads`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/board` | — |
| `GET` | `/:leadId/history` | — |
| `POST` | `/` | — |
| `POST` | `/bulk-update` | — |
| `POST` | `/import-csv` | — |
| `PATCH` | `/:leadId` | — |
| `GET` | `/:leadId/timeline` | — |
| `POST` | `/:leadId/timeline` | — |
| `DELETE` | `/:leadId` | — |
| `POST` | `/:leadId/restore` | — |
| `DELETE` | `/:leadId/permanent` | — |
| `POST` | `/:leadId/convert` | — |

### `meetings` — 12 routes

**Base path:** `/api/v1/meetings`  
**Module-wide guards:** `auth` · `tenant` · `module:meetings`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `POST` | `/` | — |
| `PATCH` | `/:meetingId` | — |
| `DELETE` | `/:meetingId` | — |
| `GET` | `/types` | — |
| `POST` | `/types` | — |
| `GET` | `/types/:meetingTypeId` | — |
| `PATCH` | `/types/:meetingTypeId` | — |
| `DELETE` | `/types/:meetingTypeId` | — |
| `GET` | `/types/:meetingTypeId/availability` | — |
| `PUT` | `/types/:meetingTypeId/availability` | — |
| `GET` | `/hosts/options` | — |

### `notifications` — 10 routes

**Base path:** `/api/v1/notifications`  
**Module-wide guards:** `auth` · `tenant` · `module:notifications`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/overview` | — |
| `GET` | `/` | — |
| `GET` | `/list` | — |
| `GET` | `/preview` | — |
| `GET` | `/stream` | — |
| `PATCH` | `/read-all` | — |
| `POST` | `/mark-all-read` | — |
| `PATCH` | `/:notificationId` | — |
| `POST` | `/:notificationId/read` | — |
| `DELETE` | `/:notificationId` | — |

### `outreach` — 18 routes

**Base path:** `/api/v1/outreach`  
**Module-wide guards:** `auth` · `tenant` · `module:outreach`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/dashboard` | — |
| `GET` | `/accounts` | — |
| `GET` | `/contacts` | — |
| `POST` | `/accounts` | — |
| `PATCH` | `/accounts/:accountId` | — |
| `DELETE` | `/accounts/:accountId` | — |
| `POST` | `/contacts` | — |
| `PATCH` | `/contacts/:contactId` | — |
| `DELETE` | `/contacts/:contactId` | — |
| `GET` | `/lists` | — |
| `POST` | `/lists` | — |
| `POST` | `/lists/:listId/members` | — |
| `POST` | `/import-csv` | — |
| `POST` | `/examples` | — |
| `POST` | `/templates/preview` | — |
| `POST` | `/templates/send` | — |
| `POST` | `/templates/send-list` | — |
| `POST` | `/run-now` | — |

### `partners` — 12 routes

**Base path:** `/api/v1/partners`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/me/companies` | `auth` |
| `GET` | `/me/dashboard` | `auth` · `tenant` |
| `DELETE` | `/me/companies/:companyId` | `auth` |
| `GET` | `/` | `module:partners` · `auth` · `tenant` |
| `GET` | `/users` | `module:partners` · `auth` · `tenant` |
| `GET` | `/:partnerId` | `module:partners` · `auth` · `tenant` |
| `POST` | `/` | `module:partners` · `auth` · `tenant` |
| `POST` | `/users` | `module:partners` · `auth` · `tenant` |
| `PATCH` | `/:partnerId` | `module:partners` · `auth` · `tenant` |
| `PATCH` | `/users/:partnerUserId` | `module:partners` · `auth` · `tenant` |
| `DELETE` | `/:partnerId` | `module:partners` · `auth` · `tenant` |
| `DELETE` | `/users/:partnerUserId` | `module:partners` · `auth` · `tenant` |

### `public-runtime` — 15 routes

**Base path:** `/api/v1/public`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/email/open/:token` | — |
| `GET` | `/email/click/:token` | — |
| `POST` | `/email/reply-webhook` | `rate:publicWebhookStrict` |
| `POST` | `/email/resend/webhook` | — |
| `GET` | `/forms/:slug` | — |
| `POST` | `/forms/:slug/submit` | `rate:publicFormSubmit` |
| `GET` | `/meetings/:meetingTypeSlug/:hostSlug` | — |
| `GET` | `/meetings/:meetingTypeSlug/:hostSlug/slots` | — |
| `POST` | `/meetings/:meetingTypeSlug/:hostSlug/book` | `rate:publicFormSubmit` |
| `GET` | `/meetings/bookings/:token` | — |
| `POST` | `/meetings/bookings/:token/reschedule` | `rate:publicFormSubmit` |
| `GET` | `/whatsapp/webhook` | — |
| `GET` | `/whatsapp/webhook/:webhookKey` | — |
| `POST` | `/whatsapp/webhook` | — |
| `POST` | `/whatsapp/webhook/:webhookKey` | — |

### `reports` — 3 routes

**Base path:** `/api/v1/reports`  
**Module-wide guards:** `auth` · `tenant` · `module:reports`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/dashboard` | — |
| `GET` | `/summary` | — |

### `sequences` — 8 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/sequences` | — |
| `GET` | `/sequences/list` | — |
| `POST` | `/sequences` | `role>=admin` |
| `GET` | `/sequences/:sequenceId/steps` | — |
| `GET` | `/sequences/:sequenceId/analytics` | — |
| `POST` | `/sequence-enrollments/:sequenceId` | `role>=admin` |
| `GET` | `/sequence-enrollments/:sequenceId` | — |
| `GET` | `/sequence-runs/:sequenceId` | — |

### `settings` — 22 routes

**Base path:** `/api/v1/settings`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/pipelines` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/pipelines` | `module:settings` · `auth` · `tenant` |
| `GET` | `/lead-sources` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/lead-sources` | `module:settings` · `auth` · `tenant` |
| `GET` | `/company-preferences` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/company-preferences` | `module:settings` · `auth` · `tenant` |
| `GET` | `/custom-fields` | `module:settings` · `auth` · `tenant` |
| `GET` | `/crm-form-suggestions` | `auth` · `tenant` |
| `PATCH` | `/custom-fields` | `module:settings` · `auth` · `tenant` |
| `GET` | `/tags` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/tags` | `module:settings` · `auth` · `tenant` |
| `GET` | `/notification-rules` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/notification-rules` | `module:settings` · `auth` · `tenant` |
| `GET` | `/integrations` | `module:integrations` · `auth` · `tenant` |
| `GET` | `/integration-hub` | `module:integrations` · `auth` · `tenant` |
| `GET` | `/runtime-readiness` | `module:settings` · `auth` · `tenant` |
| `GET` | `/outreach-agent` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/outreach-agent` | `module:settings` · `auth` · `tenant` |
| `PATCH` | `/integrations` | `module:integrations` · `auth` · `tenant` |
| `POST` | `/integrations/oauth/link` | `module:integrations` · `auth` · `tenant` |
| `POST` | `/integrations/oauth/disconnect` | `module:integrations` · `auth` · `tenant` |

### `social` — 18 routes

**Base path:** `/api/v1/social`  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/accounts` | — |
| `GET` | `/whatsapp/log` | — |
| `POST` | `/accounts` | `role>=admin` |
| `PATCH` | `/accounts/:accountId` | `role>=admin` |
| `DELETE` | `/accounts/:accountId` | `role>=admin` |
| `GET` | `/inbox` | — |
| `POST` | `/capture` | `role>=admin` · `rate:adminSensitive` |
| `GET` | `/inbox/:conversationId/messages` | — |
| `POST` | `/inbox/:conversationId/messages` | `role>=admin` |
| `PATCH` | `/inbox/:conversationId` | `role>=admin` |
| `POST` | `/inbox/:conversationId/convert-to-lead` | `role>=admin` |
| `POST` | `/whatsapp/send` | `role>=admin` · `rate:sendMessage` |
| `POST` | `/whatsapp/test-send` | `role>=admin` · `rate:sendMessage` |
| `POST` | `/whatsapp-inbox-actions/:conversationId/assign` | `role>=admin` |
| `POST` | `/whatsapp-inbox-actions/:conversationId/takeover` | `role>=admin` |
| `POST` | `/whatsapp-inbox-actions/:conversationId/resolve` | `role>=admin` |
| `GET` | `/whatsapp-inbox-actions/:conversationId/status-timeline` | — |

### `tasks` — 15 routes

**Base path:** `/api/v1/tasks`  
**Module-wide guards:** `auth` · `tenant` · `module:tasks`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/assignees` | — |
| `GET` | `/association-options` | — |
| `GET` | `/summary` | — |
| `GET` | `/calendar` | — |
| `GET` | `/reminders` | — |
| `GET` | `/follow-ups` | — |
| `GET` | `/:taskId` | — |
| `POST` | `/` | — |
| `POST` | `/follow-ups` | — |
| `POST` | `/:taskId/send-reminder` | — |
| `PATCH` | `/:taskId` | — |
| `PATCH` | `/follow-ups/:followUpId` | — |
| `DELETE` | `/:taskId` | — |
| `DELETE` | `/follow-ups/:followUpId` | — |

### `templates` — 8 routes

**Base path:** `/api/v1/templates`  
**Module-wide guards:** `auth` · `tenant` · `module:templates`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/list` | — |
| `GET` | `/:templateId` | — |
| `POST` | `/` | — |
| `PATCH` | `/:templateId` | — |
| `DELETE` | `/:templateId` | — |
| `POST` | `/:templateId/restore` | — |
| `DELETE` | `/:templateId/permanent` | — |

### `users` — 7 routes

**Base path:** `/api/v1/users`  
**Module-wide guards:** none — per-route only

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/` | — |
| `GET` | `/current-company` | `module:teams` · `auth` · `tenant` |
| `GET` | `/memberships/:membershipId` | `module:teams` · `auth` · `tenant` |
| `GET` | `/memberships/:membershipId/activity` | `module:teams` · `auth` · `tenant` |
| `GET` | `/memberships/:membershipId/assigned-leads` | `module:teams` · `auth` · `tenant` |
| `PATCH` | `/memberships/:membershipId` | `module:teams` · `auth` · `tenant` |
| `DELETE` | `/memberships/:membershipId` | `module:teams` · `auth` · `tenant` |

### `whatsapp` — 27 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/whatsapp` | `module:whatsapp-crm` |
| `GET` | `/whatsapp/dashboard/stats` | `module:whatsapp-crm` |
| `GET` | `/whatsapp/dashboard/connections` | `anyModule:whatsapp-crm,whatsapp-integrations,whatsapp-settings` |
| `GET` | `/whatsapp/dashboard/recent-events` | `module:whatsapp-crm` |
| `GET` | `/whatsapp/dashboard/recent-activity` | `module:whatsapp-crm` |
| `GET` | `/whatsapp/onboarding/status` | `module:whatsapp-integrations` |
| `POST` | `/whatsapp/onboarding/embedded/exchange` | `role>=admin` · `module:whatsapp-integrations` |
| `POST` | `/whatsapp/messages` | `role>=admin` · `module:whatsapp-inbox` |
| `GET` | `/whatsapp/messages/:messageId` | `module:whatsapp-inbox` |
| `GET` | `/whatsapp/conversations/:conversationId/session` | `module:whatsapp-inbox` |
| `POST` | `/whatsapp/media` | `role>=admin` · `module:whatsapp-inbox` |
| `GET` | `/whatsapp/pricing/rates` | `module:whatsapp-integrations` |
| `POST` | `/whatsapp/pricing/estimate` | `module:whatsapp-integrations` |
| `POST` | `/whatsapp/pricing/import-rate-card` | `role>=admin` · `module:whatsapp-integrations` |
| `GET` | `/whatsapp-workspaces` | `module:whatsapp-integrations` |
| `POST` | `/whatsapp-workspaces` | `role>=admin` · `module:whatsapp-integrations` |
| `PATCH` | `/whatsapp-workspaces/:workspaceId` | `role>=admin` · `module:whatsapp-integrations` |
| `DELETE` | `/whatsapp-workspaces/:workspaceId` | `role>=admin` · `module:whatsapp-integrations` |
| `POST` | `/whatsapp/workspaces/:id/sync-meta` | `role>=admin` · `anyModule:whatsapp-crm,whatsapp-integrations` |
| `POST` | `/whatsapp/workspaces/:id/test-readiness` | `role>=admin` · `module:whatsapp-integrations` |
| `GET` | `/whatsapp-templates` | `anyModule:whatsapp-templates,whatsapp-campaigns` |
| `POST` | `/whatsapp-templates` | `role>=admin` · `module:whatsapp-templates` |
| `PATCH` | `/whatsapp-templates/:templateId` | `role>=admin` · `module:whatsapp-templates` |
| `POST` | `/whatsapp-templates/sync` | `role>=admin` · `module:whatsapp-templates` |
| `POST` | `/whatsapp-templates/:templateId/submit` | `role>=admin` · `module:whatsapp-templates` |
| `POST` | `/whatsapp-templates/:templateId/refresh` | `role>=admin` · `module:whatsapp-templates` |
| `DELETE` | `/whatsapp-templates/:templateId` | `role>=admin` · `module:whatsapp-templates` |

### `whatsapp-campaigns` — 16 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/whatsapp/campaigns` | `module:whatsapp-campaigns` |
| `GET` | `/whatsapp/campaigns/:campaignId` | `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns` | `role>=admin` · `module:whatsapp-campaigns` |
| `PATCH` | `/whatsapp/campaigns/:campaignId` | `role>=admin` · `module:whatsapp-campaigns` |
| `DELETE` | `/whatsapp/campaigns/:campaignId` | `role>=admin` · `module:whatsapp-campaigns` |
| `GET` | `/whatsapp/campaigns/:campaignId/audience` | `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns/:campaignId/audience` | `role>=admin` · `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns/:campaignId/audience/segment` | `role>=admin` · `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns/:campaignId/start` | `role>=admin` · `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns/:campaignId/pause` | `role>=admin` · `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns/:campaignId/cancel` | `role>=admin` · `module:whatsapp-campaigns` |
| `POST` | `/whatsapp/campaigns/:campaignId/duplicate` | `role>=admin` · `module:whatsapp-campaigns` |
| `GET` | `/whatsapp/campaigns/:campaignId/analytics` | `module:whatsapp-campaigns` |
| `GET` | `/whatsapp/campaigns/:campaignId/logs` | `module:whatsapp-campaigns` |
| `GET` | `/whatsapp/analytics` | `module:whatsapp-analytics` |
| `POST` | `/whatsapp/templates/test-send` | `role>=admin` · `module:whatsapp-templates` |

### `whatsapp-flows` — 9 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/whatsapp/keyword-triggers` | `module:whatsapp-flow-builder` |
| `POST` | `/whatsapp/keyword-triggers` | `role>=admin` · `module:whatsapp-flow-builder` |
| `PATCH` | `/whatsapp/keyword-triggers/:triggerId` | `role>=admin` · `module:whatsapp-flow-builder` |
| `DELETE` | `/whatsapp/keyword-triggers/:triggerId` | `role>=admin` · `module:whatsapp-flow-builder` |
| `GET` | `/whatsapp/automation-rules` | `module:whatsapp-flow-builder` |
| `POST` | `/whatsapp/automation-rules` | `role>=admin` · `module:whatsapp-flow-builder` |
| `PATCH` | `/whatsapp/automation-rules/:ruleId` | `role>=admin` · `module:whatsapp-flow-builder` |
| `DELETE` | `/whatsapp/automation-rules/:ruleId` | `role>=admin` · `module:whatsapp-flow-builder` |
| `GET` | `/whatsapp/flow-analytics` | `module:whatsapp-analytics` |

### `whatsapp-inbox` — 25 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/whatsapp/realtime` | `module:whatsapp-inbox` |
| `GET` | `/whatsapp/inbox` | `module:whatsapp-inbox` |
| `GET` | `/whatsapp/inbox/:conversationId` | `module:whatsapp-inbox` |
| `GET` | `/whatsapp/inbox/:conversationId/messages` | `module:whatsapp-inbox` |
| `PATCH` | `/whatsapp/inbox/:conversationId` | `role>=admin` · `module:whatsapp-inbox` |
| `POST` | `/whatsapp/inbox/:conversationId/read` | `module:whatsapp-inbox` |
| `POST` | `/whatsapp/inbox/:conversationId/typing` | `module:whatsapp-inbox` |
| `POST` | `/whatsapp/inbox/:conversationId/messages/text` | `role>=admin` · `module:whatsapp-inbox` · `rate:sendMessage` |
| `POST` | `/whatsapp/inbox/:conversationId/messages/template` | `role>=admin` · `module:whatsapp-inbox` · `rate:sendMessage` |
| `POST` | `/whatsapp/inbox/:conversationId/messages/media` | `role>=admin` · `module:whatsapp-inbox` · `rate:sendMessage` |
| `POST` | `/whatsapp/inbox/:conversationId/messages/interactive` | `role>=admin` · `module:whatsapp-inbox` · `rate:sendMessage` |
| `GET` | `/whatsapp/inbox/:conversationId/notes` | `module:whatsapp-inbox` |
| `POST` | `/whatsapp/inbox/:conversationId/notes` | `module:whatsapp-inbox` |
| `DELETE` | `/whatsapp/inbox/notes/:noteId` | `module:whatsapp-inbox` |
| `GET` | `/whatsapp/tags` | `anyModule:whatsapp-inbox,whatsapp-contacts` |
| `POST` | `/whatsapp/tags` | `role>=admin` · `anyModule:whatsapp-inbox,whatsapp-contacts` |
| `PATCH` | `/whatsapp/tags/:tagId` | `role>=admin` · `anyModule:whatsapp-inbox,whatsapp-contacts` |
| `DELETE` | `/whatsapp/tags/:tagId` | `role>=admin` · `anyModule:whatsapp-inbox,whatsapp-contacts` |
| `GET` | `/whatsapp/contacts` | `module:whatsapp-contacts` |
| `POST` | `/whatsapp/contacts` | `role>=admin` · `module:whatsapp-contacts` |
| `POST` | `/whatsapp/contacts/bulk-import` | `role>=admin` · `module:whatsapp-contacts` |
| `GET` | `/whatsapp/contacts/export` | `module:whatsapp-contacts` |
| `PUT` | `/whatsapp/contacts/:contactHandle/tags` | `role>=admin` · `module:whatsapp-contacts` |
| `POST` | `/whatsapp/attachments` | `role>=admin` · `module:whatsapp-inbox` |
| `GET` | `/whatsapp/attachments/:attachmentId/content` | `module:whatsapp-inbox` |

### `whatsapp-settings` — 2 routes

**Base path:** `/api/v1` (absolute paths below)  
**Module-wide guards:** `auth` · `tenant`

| Method | Path | Additional guards |
|---|---|---|
| `GET` | `/whatsapp/settings` | `module:whatsapp-settings` |
| `PATCH` | `/whatsapp/settings` | `role>=admin` · `module:whatsapp-settings` |

---

## 3. Database inventory by domain

100 tables in `backend/src/db/schema.ts`. Migrations live in `backend/drizzle/` and run at API
startup from `backend/src/index.ts`.

Every business table carries `company_id`; most also carry `deleted_at` for soft deletion, and
several carry `store_id` for branch scoping.

### Identity, tenancy and access — 13

| Table | Holds |
|---|---|
| `profiles` | User profile mirrored from Supabase identity |
| `companies` | Tenant root — name, website, address, timezone, currency |
| `company_plans` | Subscription: plan code, status, interval, seat limit, price, trial end |
| `super_admins` | Platform administrators |
| `company_settings` | Pipelines, lead sources, business hours, branding, custom fields, tags, notification rules, integrations, outreach agent config |
| `stores` | Branches within a company |
| `company_custom_roles` | Named role + allowed module keys |
| `company_memberships` | User ↔ company, with role, status, branch and custom role |
| `company_invites` | Internal invites with token and status |
| `external_invites` | Outside-party invites — email, WhatsApp or link |
| `team_member_audits` | Audit of access and role changes |
| `partner_companies` · `partner_users` | Partner organisations and their users |

### Growth and referrals — 2

`referral_codes`, `referral_attributions`

### CRM core — 10

| Table | Holds |
|---|---|
| `leads` | Lead records with status, score, tags, owner, partner |
| `lead_activities` | Lead timeline |
| `customers` | Contact records |
| `contact_tags` | Contact tagging |
| `deals` | Opportunities with value, stage, status, owner, partner |
| `deal_activities` | Deal timeline |
| `tasks` | Tasks with type, priority, due date, reminder, recurrence fields |
| `follow_ups` | Follow-ups as their own entity |
| `task_associations` | Task ↔ lead / deal / customer links |
| `documents` | Files with entity association, folder label and storage metadata |

### Lead intelligence — 5

`lead_scoring_rules`, `lead_score_events`, `lead_score_history`, `lead_routing_rules`,
`lead_assignment_audits`

### Meetings — 6

`meeting_profiles`, `meeting_types`, `meeting_type_availability`, `meeting_type_breaks`,
`meetings`, `meeting_attendees`

### Forms — 2

`forms`, `form_responses`

### Campaigns, email and outreach — 14

| Table | Holds |
|---|---|
| `campaigns` | Campaign definition and status |
| `campaign_customers` | Audience membership |
| `campaign_deliveries` | Per-recipient delivery record |
| `templates` | Email / WhatsApp / SMS / task / pipeline templates |
| `email_accounts` · `connected_email_accounts` | Sender identities, OAuth-linked accounts |
| `email_messages` | Outbound queue with status |
| `email_tracking_events` | sent / delivered / opened / clicked / replied / failed |
| `email_analytics_daily` | Daily roll-up |
| `outreach_accounts` · `outreach_contacts` | Target companies and contacts |
| `outreach_lists` · `outreach_list_members` | Grouped sending |
| `outreach_agent_runs` | Agent run history |

### Automation, flows and sequences — 13

| Table | Holds |
|---|---|
| `automations` | Trigger + actions |
| `automation_runs` · `automation_run_steps` | Execution and per-step audit |
| `automation_trigger_events` | Deduplicated trigger log |
| `chatbot_flows` · `chatbot_flow_versions` | Flow definitions and versions |
| `chatbot_flow_executions` · `chatbot_flow_execution_logs` | Flow runs, node by node |
| `conversation_states` | Flow / conversation state with expiry |
| `sequence_definitions` · `sequence_steps` | Sequence and its ordered steps |
| `sequence_enrollments` · `sequence_runs` | Who is enrolled and what has run |

### Conversations and social — 10

`social_accounts`, `social_conversations`, `social_messages`, `conversation_participants`,
`conversation_tags`, `conversation_notes`, `message_attachments`, `message_status_logs`,
`notifications` / `notification_states`

### WhatsApp — 20

| Table | Holds |
|---|---|
| `whatsapp_workspaces` | WABA connection — business id, phone id, webhook key |
| `whatsapp_phone_mappings` | Phone number → workspace |
| `whatsapp_templates` | Templates synced from Meta with approval status |
| `whatsapp_webhook_events` | Inbound event queue |
| `whatsapp_sessions` | 24-hour customer-service windows |
| `whatsapp_contact_profiles` | Contacts from business conversations |
| `whatsapp_campaigns` · `whatsapp_campaign_contacts` · `whatsapp_campaign_logs` | Broadcast campaigns |
| `whatsapp_analytics_snapshots` · `whatsapp_flow_analytics_daily` | Reporting roll-ups |
| `whatsapp_outbox` | Outbound queue with retry |
| `whatsapp_message_links` · `whatsapp_message_events` | Message identity mapping and status events |
| `whatsapp_pricing_rate_cards` · `whatsapp_message_costs` | Conversation pricing |
| `whatsapp_media_assets` | Uploaded media |
| `whatsapp_keyword_triggers` · `whatsapp_automation_rules` | Flow entry points |
| `whatsapp_crm_settings` | Module settings and routing |

### Security and infrastructure — 5

`auth_refresh_tokens`, `auth_sessions`, `request_rate_limits`, `webhook_replay_guards`,
`security_audit_logs`

---

## 4. Status enums — the state machines

48 enums in `backend/src/db/schema.ts`. Each one is a state machine the product relies on; the
transitions are enforced in the controllers and runtime libraries.

### Access and tenancy

| Enum | States |
|---|---|
| `company_role` | `owner` · `admin` · `member` |
| `membership_status` | `active` · `invited` · `disabled` |
| `invite_status` | `pending` · `accepted` · `revoked` · `expired` |
| `external_invite_channel` | `email` · `whatsapp` · `link` |
| `external_invite_status` | `pending` · `completed` · `canceled` |
| `partner_status` | `active` · `inactive` |
| `partner_access_level` | `restricted` · `standard` · `manager` |
| `company_plan_status` | `trial` · `active` · `past_due` · `canceled` |
| `company_plan_interval` | `monthly` · `yearly` · `custom` |
| `auth_session_status` | `active` · `revoked` · `expired` |

### CRM

| Enum | States |
|---|---|
| `lead_status` | `new` · `qualified` · `proposal` · `won` · `lost` |
| `deal_status` | `open` · `won` · `lost` |
| `task_status` | `todo` · `in_progress` · `done` · `overdue` |
| `task_priority` | `low` · `medium` · `high` |
| `follow_up_status` | `pending` · `completed` · `missed` · `canceled` |
| `document_entity_type` | `general` · `lead` · `deal` · `customer` |
| `notification_type` | `lead` · `deal` · `task` · `campaign` |
| `form_status` | `draft` · `published` · `archived` |

### Meetings

| Enum | States |
|---|---|
| `meeting_source` | `manual` · `public_link` · `internal` |
| `meeting_status` | `scheduled` · `cancelled` · `completed` · `no_show` |

### Campaigns, email and outreach

| Enum | States |
|---|---|
| `campaign_status` | `draft` · `scheduled` · `active` · `completed` · `paused` |
| `template_type` | `email` · `whatsapp` · `sms` · `task` · `pipeline` |
| `email_account_status` | `connected` · `disconnected` |
| `email_message_status` | `queued` · `sending` · `sent` · `delivered` · `failed` |
| `email_event_type` | `sent` · `delivered` · `opened` · `clicked` · `replied` · `failed` |
| `outreach_contact_status` | `pending` · `sent` · `opened` · `replied` · `bounced` |

### Automation, flows and sequences

| Enum | States |
|---|---|
| `automation_status` | `active` · `paused` |
| `automation_run_status` | `queued` · `running` · `completed` · `failed` · `canceled` |
| `automation_step_status` | `pending` · `running` · `completed` · `failed` · `canceled` · `scheduled` |
| `chatbot_flow_status` | `draft` · `published` · `archived` |
| `chatbot_flow_entry_channel` | `whatsapp` |
| `chatbot_flow_version_state` | `draft` · `published` |
| `chatbot_flow_execution_status` | `running` · `paused` · `completed` · `failed` · `canceled` |
| `conversation_state_status` | `active` · `paused` · `completed` · `expired` |
| `sequence_status` | `draft` · `active` · `paused` · `archived` |
| `sequence_step_channel` | `email` · `whatsapp` |
| `sequence_run_status` | `queued` · `running` · `completed` · `failed` · `skipped` · `canceled` |

### Social and WhatsApp

| Enum | States |
|---|---|
| `social_platform` | `instagram` · `facebook` · `whatsapp` · `linkedin` |
| `social_account_status` | `connected` · `disconnected` |
| `social_conversation_status` | `open` · `assigned` · `closed` |
| `social_message_direction` | `inbound` · `outbound` |
| `whatsapp_template_status` | `draft` · `approved` · `rejected` · `paused` |
| `whatsapp_outbox_status` | `queued` · `sending` · `sent` · `retrying` · `failed` · `blocked` · `canceled` |
| `whatsapp_webhook_event_status` | `queued` · `processing` · `processed` · `ignored` · `failed` |
| `whatsapp_message_event_type` | `accepted` · `sent` · `delivered` · `read` · `failed` |
| `whatsapp_pricing_category` | `marketing` · `utility` · `authentication` · `authentication_international` · `service` |
| `whatsapp_message_cost_status` | `estimated` · `final` · `waived` |

---

## 5. Environment variables that change behaviour

The ones that change how the system behaves at runtime, as opposed to simple credentials. Full
lists live in `backend/.env.example` and `frontend/.env.example`; parsing is in
`backend/src/lib/config.ts`.

| Variable | Effect |
|---|---|
| `RUNTIME_WORKER_ENABLED` | **Off means nothing in §8 of the system flow runs.** Automation runs, email and WhatsApp queues, campaigns and sequences all accumulate without being processed |
| `RUNTIME_POLL_INTERVAL_MS` | How often the worker ticks — the effective latency of every delayed action |
| `FRONTEND_URL` | The only allowed CORS origin; a mismatch blocks the whole frontend |
| `BACKEND_URL` · `AUTH_CALLBACK_URL` | OAuth and webhook callback construction; a mismatch breaks sign-in and integrations |
| `ACCESS_TOKEN_SECRET` · `REFRESH_TOKEN_SECRET` | Token signing — rotating them invalidates every session |
| `AUTH_DEBUG_LOGS` | Verbose auth tracing; leave off in production |
| `SUPABASE_URL` · `SUPABASE_ANON_KEY` · `SUPABASE_SERVICE_ROLE_KEY` | Identity and storage |
| `WHATSAPP_*` | Cloud API credentials, webhook verify token and app secret used for signature verification |
| `GOOGLE_CLIENT_ID` · `GOOGLE_CLIENT_SECRET` · `GOOGLE_GMAIL_REDIRECT_URI` | Gmail OAuth outreach |
| `RESEND_*` · `SMTP_*` | Email delivery providers |
| `DATABASE_URL` | PostgreSQL connection |

---

## Regenerating this appendix

Sections 2 to 4 are mechanical. If the code moves, regenerate rather than hand-edit:

- **Route table** — walk `backend/src/modules/*/route.ts`, reading `basePath`, `.use("*", …)`
  guards and each `.get|post|put|patch|delete` call with the middleware in its argument list.
- **Table inventory** — every `pgTable("name", …)` in `backend/src/db/schema.ts`.
- **Enums** — every `pgEnum("name", [...])` in the same file.

---

**Back to:** [README](README.md) · [01 System Flow](01-system-flow.md) ·
[02 Modules and Features](02-modules-and-features.md) ·
[03 Roles and Permissions](03-roles-and-permissions.md) · [04 Role Flows](04-role-flows.md) ·
[05 Gap Analysis](05-gap-analysis.md)
