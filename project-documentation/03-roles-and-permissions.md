# 03 — Roles and Permissions

Who exists, what controls their access, and exactly what each role can reach.

---

## The four layers of access control

Access is not one check. It is four independent checks, applied in order. A request must clear
every layer that applies to its route. Understanding this is the difference between reading the
permission model correctly and guessing at it.

```mermaid
flowchart TD
    REQ["Authenticated request"] --> L1

    L1{"Layer 1 — Identity<br/>requireAuth"}
    L1 -->|"no valid token<br/>or session revoked"| D1["401"]
    L1 -->|ok| SA["isSuperAdmin resolved<br/>from super_admins table"]

    SA --> SAGATE{"Is this a<br/>super-admin route?"}
    SAGATE -->|"yes and not super admin"| D2["403"]
    SAGATE -->|"yes and super admin"| ALLOW["allowed"]
    SAGATE -->|no| L2

    L2{"Layer 2 — Tenant<br/>requireTenant"}
    L2 -->|"no active membership<br/>in x-company-id"| D3["403 + isolation<br/>violation logged"]
    L2 -->|"branch not in company"| D3
    L2 -->|ok| CTX["tenant context:<br/>companyId · role · storeId<br/>customRoleId · customRoleModules"]

    CTX --> L3
    L3{"Layer 3 — Module<br/>requireModuleAccess"}
    L3 -->|"role is owner or admin"| L4
    L3 -->|"role is member<br/>AND no custom role assigned"| L4
    L3 -->|"custom role includes<br/>this module key"| L4
    L3 -->|"custom role excludes it"| D4["403 — module not allowed"]

    L4{"Layer 4 — Role rank<br/>requireRole"}
    L4 -->|"owner 3 ≥ minimum"| ALLOW
    L4 -->|"admin 2 ≥ minimum"| ALLOW
    L4 -->|"member 1 < minimum"| D5["403 — needs higher role"]
    L4 -->|"no minimum on route"| ALLOW
```

### Layer 1 — Identity, `requireAuth`

Verifies the access token (from the `Authorization: Bearer` header or the `crm_access_token`
cookie), then confirms the session row in `auth_sessions` is still active. It also looks the user
up in `super_admins` and sets `isSuperAdmin` on the request. *Super-admin status is a property of
the user account, not of any company membership.*

### Layer 2 — Tenant, `requireTenant`

Resolves which company and which branch this request operates on:

- Company comes from the `x-company-id` header or a `companyId` query parameter. With neither, the
  **oldest active membership** is used.
- Branch comes from `x-store-id`, falling back to the branch pinned on the membership.
- Before resolving, partner memberships are provisioned or repaired for this user.
- A request for a company with no active membership is recorded as a **tenant isolation violation**
  and then refused.

### Layer 3 — Module, `requireModuleAccess` / `requireAnyModuleAccess`

This is the layer that surprises people. It passes in **three** situations:

1. The role is `owner` or `admin` — module scoping does not apply to them at all.
2. The role is `member` **and no custom role is attached** — also passes everything.
3. The role is `member`, a custom role is attached, and the module key is in that role's list.

> **The rule to remember:** module restriction only exists once a **custom role** is attached to a
> membership. A plain `member` with no custom role has the same module reach as an admin at the API
> level; what actually holds them back is Layer 4 and the UI navigation.

### Layer 4 — Role rank, `requireRole`

A simple numeric comparison — `owner: 3`, `admin: 2`, `member: 1` — against the route's minimum.
This is what makes configuration, messaging and automation writes admin-only regardless of module
access.

### The fifth gate — `requireSuperAdmin`

Separate from the four. Used by the whole `/admin` module and by `PATCH /companies/:id/plan`. It
checks `isSuperAdmin` only; it does not need a tenant context.

*Source: `backend/src/middleware/auth.ts`, `backend/src/middleware/roles.ts`,
`backend/src/lib/partner-role-access.ts`, `backend/src/lib/tenant-isolation.ts`.*

---

## Role inventory

| Role | Rank | Where it comes from | Scope |
|---|---|---|---|
| **Super Admin** | — | `super_admins` row with `is_active = true` | Platform-wide, across every tenant |
| **Owner** | 3 | Created by completing onboarding | One company; full control |
| **Admin** | 2 | Invited with role `admin`, or promoted | One company; everything except owner-only concerns |
| **Member** | 1 | Invited with role `member` | One company; CRM execution |
| **Member + custom role** | 1 | Member with `custom_role_id` set | One company, restricted to that role's module list |
| **Partner User** | 1 | `partner_users` row → auto `member` + "Partner" custom role | One or more companies, 15 modules |
| **Public visitor** | — | No account | Public runtime endpoints only |

Membership status is independent of role: `active`, `invited`, `disabled`. Only `active`
memberships resolve a tenant context.

### Custom roles

A custom role is a name plus a list of module keys (`company_custom_roles.modules`). Any subset of
the 27 keys is valid, so a company can model "Sales Rep", "Support Agent", "Marketing" or anything
else without code changes. Managing custom roles requires `module:teams`.

### The Partner role is managed by the system

`ensurePartnerCustomRole` guarantees every company with partner users has a custom role literally
named **"Partner"** carrying the 15 partner module keys. If someone edits that role and removes
modules, the next partner request detects the drift and restores them. Do not use the name
"Partner" for a hand-made role.

---

## The 27 module keys

| Key | Owner | Admin | Member, no custom role | Member, custom role | Partner |
|---|:-:|:-:|:-:|:-:|:-:|
| `outreach` | ✅ | ✅ | ✅ | if granted | ✅ |
| `contacts` | ✅ | ✅ | ✅ | if granted | ✅ |
| `leads` | ✅ | ✅ | ✅ | if granted | ✅ |
| `deals` | ✅ | ✅ | ✅ | if granted | ✅ |
| `forms` | ✅ | ✅ | ✅ | if granted | ✅ |
| `templates` | ✅ | ✅ | ✅ | if granted | ✅ |
| `teams` | ✅ | ✅ | ✅ | if granted | ❌ |
| `tasks` | ✅ | ✅ | ✅ | if granted | ✅ |
| `meetings` | ✅ | ✅ | ✅ | if granted | ✅ |
| `campaigns` | ✅ | ✅ | ✅ | if granted | ✅ |
| `reports` | ✅ | ✅ | ✅ | if granted | ✅ |
| `settings` | ✅ | ✅ | ✅ | if granted | ❌ |
| `social` | ✅ | ✅ | ✅ | if granted | ❌ |
| `automation` | ✅ | ✅ | ✅ | if granted | ❌ |
| `partners` | ✅ | ✅ | ✅ | if granted | ❌ |
| `documents` | ✅ | ✅ | ✅ | if granted | ✅ |
| `notifications` | ✅ | ✅ | ✅ | if granted | ❌ |
| `integrations` | ✅ | ✅ | ✅ | if granted | ✅ |
| `whatsapp-crm` | ✅ | ✅ | ✅ | if granted | ✅ |
| `whatsapp-integrations` | ✅ | ✅ | ✅ | if granted | ❌ |
| `whatsapp-inbox` | ✅ | ✅ | ✅ | if granted | ✅ |
| `whatsapp-contacts` | ✅ | ✅ | ✅ | if granted | ✅ |
| `whatsapp-campaigns` | ✅ | ✅ | ✅ | if granted | ❌ |
| `whatsapp-templates` | ✅ | ✅ | ✅ | if granted | ❌ |
| `whatsapp-flow-builder` | ✅ | ✅ | ✅ | if granted | ❌ |
| `whatsapp-analytics` | ✅ | ✅ | ✅ | if granted | ❌ |
| `whatsapp-settings` | ✅ | ✅ | ✅ | if granted | ❌ |

*Partner set from `partnerRoleModules` in `backend/src/lib/company-role-modules.ts` — 15 of 27.*

---

## Matrix A — module × role, by operation

Read this as: *given the module is reachable (Layer 3 passed), what can this role do?*
A member reaches a module either by having no custom role at all, or by that module being granted.

| Module | Owner | Admin | Member | Partner |
|---|---|---|---|---|
| **Dashboard / Reports / Stats** | read | read | read | read, own-scope |
| **Company profile & branches** | read + edit | read + edit | read only | read only, may leave company |
| **Company plan** | read | read | read | read |
| **Contacts** | full CRUD + import + convert | full | full | full |
| **Leads** | full CRUD + import + bulk + convert | full | full | full |
| **Deals** | full CRUD + bulk + convert | full | full | full |
| **Tasks & Follow-ups** | full | full | full | full |
| **Meetings & booking links** | full | full | full | full |
| **Forms** | full + publish | full + publish | full + publish | full + publish |
| **Documents** | full + upload | full | full | full |
| **Notifications** | full | full | full | — |
| **Templates** | full | full | full | full |
| **Campaigns** | full + launch + sender identity | full | full | full |
| **Outreach** | full + run now | full | full | full |
| **Sequences** | read + **create/enroll** | read + **create/enroll** | **read only** | read only |
| **Automation** | read + **create/edit/delete/test/cancel** | same | **read only** | — |
| **Chatbot Flows** | full — **module requires admin** | full | **no access** | — |
| **Lead Intelligence** | read + **rules/routing writes** | same | **read only** | read only |
| **Social** | read + **all writes** | same | **read only** | — |
| **WhatsApp Dashboard** | read | read | read | read |
| **WhatsApp Inbox** | read + **send/assign/tag** | same | **read + notes + read-receipts only** | read + notes |
| **WhatsApp Contacts** | read + **create/import/tag** | same | **read + export only** | read + export |
| **WhatsApp Campaigns** | read + **all writes** | same | **read only** | — |
| **WhatsApp Templates** | read + **all writes** | same | **read only** | — |
| **WhatsApp Flow Builder** | read + **all writes** | same | **read only** | — |
| **WhatsApp Integrations** | read + **connect/sync/pricing** | same | **read only** | — |
| **WhatsApp Analytics** | read | read | read | — |
| **WhatsApp Settings** | read + **edit** | same | **read only** | — |
| **Team & Users** | full + invite + role change | full | full *(if module reachable)* | — |
| **Company Roles** | full | full | full *(if reachable)* | — |
| **Referral links** | **create/list** | **create/list** | ❌ | — |
| **Partners** | full | full | full *(if reachable)* | own dashboard only |
| **Settings** | read + edit | read + edit | read + edit *(if reachable)* | — |
| **Integrations** | read + edit + OAuth | same | same *(if reachable)* | read |
| **Super Admin** | ❌ | ❌ | ❌ | ❌ |
| **Feedback / bug report** | ✅ | ✅ | ✅ | ✅ |

Bold entries mark operations gated by `requireRole("admin")` — the places where a member, however
their modules are configured, is read-only.

---

## Admin-only write operations, in full

Every route in the codebase carrying `requireRole("admin")`. A plain member cannot reach these
regardless of module grants.

| Area | Operations |
|---|---|
| Company | `PATCH /companies/current`, create and update branches, `PATCH /companies/:id/plan` *(super admin)* |
| Automation | create, update, delete, test-run, cancel a run |
| Chatbot Flows | **the entire module** — `requireRole("admin")` is applied to `*` |
| Lead Intelligence | all scoring rules, seed defaults, manual score events, recalculate, all routing rules, route a lead |
| Sequences | create a sequence, enroll into a sequence |
| Social | connect / update / disconnect accounts, capture, reply, update conversation, convert to lead, WhatsApp send and test-send, assign / takeover / resolve |
| Team | create and list referral links |
| WhatsApp — connection | embedded-signup exchange, create / update / delete workspaces, sync from Meta, readiness test, import rate card |
| WhatsApp — messaging | send message, upload media, send text / template / media / interactive from the inbox, update a conversation |
| WhatsApp — contacts | create, bulk import, set tags |
| WhatsApp — tags | create, rename, delete |
| WhatsApp — templates | create, update, sync, submit to Meta, refresh, delete, test-send |
| WhatsApp — campaigns | create, update, delete, build audience, segment audience, start, pause, cancel, duplicate |
| WhatsApp — flow builder | all keyword triggers and automation rules |
| WhatsApp — settings | `PATCH /whatsapp/settings` |

---

## Matrix B — what each role sees in the UI

Navigation visibility is a **separate filter** from API access, driven by `minRole`,
`superAdminOnly` and `partnerAccessOnly` in `frontend/src/components/app-shell.tsx`, and then by
the custom-role module list. A member can often call an API whose nav item is hidden from them.

The filter runs in this exact order, and the third rule is the one that matters most:

1. `superAdminOnly` items are hidden unless `isSuperAdmin`.
2. `partnerAccessOnly` items are hidden unless the user is a partner user; **Settings is
   explicitly hidden** from a partner membership.
3. **If the member has a custom role with modules, items that carry a `moduleKey` are matched on
   the module list alone — `minRole` is not applied to them.** A scoped member therefore sees every
   granted module, including items marked `minRole: admin`.
4. Everything else falls back to role rank vs `minRole`.

| Nav group | Item | `minRole` | Owner | Admin | Member *(no custom role)* | Partner |
|---|---|:-:|:-:|:-:|:-:|:-:|
| Home | Company | member | ❌ | ❌ | ❌ | ✅ |
| Home | Dashboard | member | ✅ | ✅ | ✅ | ✅ |
| Home | Report | admin | ✅ | ✅ | ❌ | ✅ |
| CRM | Leads | member | ✅ | ✅ | ✅ | ✅ |
| CRM | Deals | member | ✅ | ✅ | ✅ | ✅ |
| CRM | Contacts | member | ✅ | ✅ | ✅ | ✅ |
| CRM | Tasks | member | ✅ | ✅ | ✅ | ✅ |
| CRM | Forms | admin | ✅ | ✅ | ❌ | ✅ |
| CRM | Notifications | admin | ✅ | ✅ | ❌ | ❌ |
| Marketing | Outreach | admin | ✅ | ✅ | ❌ | ✅ |
| Marketing | Campaigns | admin | ✅ | ✅ | ❌ | ✅ |
| Marketing | Templates | admin | ✅ | ✅ | ❌ | ✅ |
| Marketing | Files | member | ✅ | ✅ | ✅ | ✅ |
| Marketing | Social | admin | ✅ | ✅ | ❌ | ❌ |
| WhatsApp CRM | Dashboard | admin | ✅ | ✅ | ❌ | ✅ |
| WhatsApp CRM | Integrations | admin | ✅ | ✅ | ❌ | ❌ |
| WhatsApp CRM | Inbox | admin | ✅ | ✅ | ❌ | ✅ |
| WhatsApp CRM | Contacts | admin | ✅ | ✅ | ❌ | ✅ |
| WhatsApp CRM | Campaigns | admin | ✅ | ✅ | ❌ | ❌ |
| WhatsApp CRM | Templates | admin | ✅ | ✅ | ❌ | ❌ |
| WhatsApp CRM | Flow Builder | admin | ✅ | ✅ | ❌ | ❌ |
| WhatsApp CRM | Analytics | admin | ✅ | ✅ | ❌ | ❌ |
| WhatsApp CRM | Settings | admin | ✅ | ✅ | ❌ | ❌ |
| Users | Meetings | member | ✅ | ✅ | ✅ | ✅ |
| Users | Team | admin | ✅ | ✅ | ❌ | ❌ |
| Users | Partners | admin | ✅ | ✅ | ❌ | ❌ |
| Users | Settings | admin | ✅ | ✅ | ❌ | ❌ *(force-hidden)* |
| Add Ons | Integrations | admin | ✅ | ✅ | ❌ | ✅ |
| Add Ons | Stats | admin | ✅ | ✅ | ❌ | ✅ |
| Add Ons | Invite | member | ✅ | ✅ | ✅ | ✅ |
| Add Ons | Super Admin | — | only if super admin | only if super admin | only if super admin | only if super admin |
| *(ungrouped)* | Automation | admin | ✅ | ✅ | ❌ | ❌ |
| *(ungrouped)* | Chatbot Flows | admin | ✅ | ✅ | ❌ | ❌ |

**Super Admin is additive, not a role of its own in the sidebar.** Being a super admin only unlocks
the *Super Admin* item. Every other item still follows the user's company role in the active
membership — a super admin whose membership is `member` sees a member's sidebar plus Super Admin.

**The default member sidebar is deliberately narrow:** Dashboard, Leads, Deals, Contacts, Tasks,
Files, Meetings, Invite. Everything else is `minRole: admin`.

**A scoped member can see more than a plain member.** Because rule 3 skips `minRole` for
module-keyed items, granting a custom role the `campaigns` key shows a member the Campaigns screen
even though its `minRole` is `admin` — and the API will then allow reads but refuse the
admin-gated writes. This is how a partner sees Outreach, Campaigns, Templates, Forms, Report,
Stats, Integrations and the WhatsApp Inbox despite being a `member`.

---

## Where each role lands after login

`resolveAuthenticatedRouteFromMe` in `frontend/src/lib/partner-access.ts`:

| Condition | Destination |
|---|---|
| `needsOnboarding` and not super admin | `/company-onboarding?step=1` |
| Partner memberships in more than one company | `/dashboard/company` — company picker |
| Everything else | `/dashboard` |

---

## Practical notes for configuring access

1. **To restrict a member, give them a custom role.** A member with no custom role is not
   restricted at the API layer.
2. **A custom role cannot grant admin powers.** Module keys open modules; they do not raise role
   rank. Anything bold in Matrix A still needs `admin`.
3. **Chatbot Flows cannot be delegated to a member.** The whole module carries
   `requireRole("admin")`, so granting the `automation` or `whatsapp-flow-builder` key to a member
   has no effect there.
4. **Do not create a custom role named "Partner".** The system owns that name and will rewrite its
   module list.
5. **Changing the nav is not changing permissions.** `app-shell.tsx` controls visibility only;
   authorisation lives in the middleware.
6. **Granting a module to a scoped member also reveals admin-level screens.** The nav filter skips
   `minRole` for module-keyed items once a custom role is attached, so the screen appears and the
   API then refuses the admin-gated writes on it. Expect read-only screens, not hidden ones.
6. **Super admin is not a company role.** It grants the `/admin` module and plan changes — not
   automatic access to any tenant's CRM data.

---

**Next:** [04 — Role Flows](04-role-flows.md)
