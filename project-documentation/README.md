# CRM SaaS — Project Documentation

Functional documentation for the `crm-saas` platform: how the software flows, what modules
exist, what each module does, and what each role can see and do.

Everything here is derived from the code in this repository (`backend/src`, `frontend/src`,
`backend/src/db/schema.ts`) as of the current `main` branch — not from a specification. Where
the product differs from the original scope document (`SaaS_CRM_Modules.docx`), the difference
is recorded in [05-gap-analysis.md](05-gap-analysis.md).

---

## What this product is

A **multi-tenant CRM SaaS**. One deployment serves many companies. Each company gets its own
workspace with branches, members, roles, pipeline data, outbound messaging, automation and a
dedicated WhatsApp Business workspace.

| | |
|---|---|
| Frontend | Next.js 16 (App Router) + React 19 + Tailwind 4 — `frontend/` |
| Backend | Bun + Hono REST API at `/api/v1` — `backend/` |
| Database | PostgreSQL via Drizzle ORM — ~100 tables |
| Auth | Supabase identity + backend-issued JWT access/refresh tokens + server-side sessions |
| Background work | In-process runtime worker polling queues on an interval |
| Integrations | Meta WhatsApp Cloud API, Gmail OAuth, Resend / SMTP, social platforms |
| Size | 32 API modules · 384 routes · 80+ frontend screens · 27 permission modules |

---

## How to read this set

| Document | Read it for |
|---|---|
| **[01-system-flow.md](01-system-flow.md)** | How the system works end to end. Architecture, request lifecycle, tenancy, signup/onboarding, lead and deal lifecycles, the inbound capture pipeline, the background worker, automation execution, WhatsApp message flow, email delivery and tracking. **11 diagrams.** |
| **[02-modules-and-features.md](02-modules-and-features.md)** | The module list and the features inside each module. Every module has purpose, feature list, screens, API surface, tables, and what it connects to. |
| **[03-roles-and-permissions.md](03-roles-and-permissions.md)** | The role model and the four layers of access control, plus the full module × role permission matrix and the UI visibility matrix. |
| **[04-role-flows.md](04-role-flows.md)** | What each role actually does, day to day — one journey diagram per role, plus a cross-role swimlane for a single lead. |
| **[05-gap-analysis.md](05-gap-analysis.md)** | Built vs. the original `SaaS_CRM_Modules.docx` scope: what is done, partial, missing, or built differently — and what was built beyond scope. |
| **[06-reference-maps.md](06-reference-maps.md)** | Engineering appendix: the full route table with guards, the table inventory by domain, and every status enum as a state list. |

**Suggested reading order**

- *New developer*: 01 → 06 → 02 → 03
- *Product / client / sales*: 02 → 04 → 05
- *QA / test planning*: 03 → 04 → 06
- *Architect reviewing the design*: 01 → 03 → 05

---

## Diagrams

Diagrams are written as [Mermaid](https://mermaid.js.org) code blocks inside the Markdown, so they
render directly in GitHub, VS Code (Markdown Preview), Notion and most Markdown viewers, and stay
editable as text.

Each diagram is also saved as a standalone source in [`diagrams/`](diagrams/) so it can be pasted
into [Mermaid Live Editor](https://mermaid.live), draw.io or a slide deck on its own. Those files
are **generated** — edit the Markdown, not them.

**20 diagrams**, listed in [`diagrams/README.md`](diagrams/README.md):

| # | File | Diagram | From |
|---|---|---|---|
| 1 | `01-system-architecture.mmd` | System architecture | 01 |
| 2 | `02-request-lifecycle-and-guard-chain.mmd` | Request lifecycle and guard chain | 01 |
| 3 | `03-multi-tenancy-and-data-scoping.mmd` | Multi-tenancy and data scoping | 01 |
| 4 | `04-signup-onboarding-and-workspace-bootstrap.mmd` | Signup → onboarding → bootstrap, all three paths | 01 |
| 5 | `05-lead-lifecycle.mmd` | Lead lifecycle state machine | 01 |
| 6 | `06-deal-lifecycle.mmd` | Deal lifecycle state machine | 01 |
| 7 | `07-inbound-capture-and-lead-intelligence-pipeline.mmd` | Capture → score → route → act | 01 |
| 8 | `08-background-runtime-worker.mmd` | Runtime worker tick, all ten jobs | 01 |
| 9 | `09-automation-execution.mmd` | Automation run execution | 01 |
| 10 | `10-whatsapp-message-flow.mmd` | WhatsApp inbound and outbound | 01 |
| 11 | `11-email-campaign-and-sequence-delivery-with-tracking.mmd` | Email delivery and tracking | 01 |
| 12 | `12-the-four-layers-of-access-control.mmd` | Permission resolution decision tree | 03 |
| 13 | `13-super-admin.mmd` | Super Admin journey | 04 |
| 14 | `14-company-owner.mmd` | Company Owner journey | 04 |
| 15 | `15-admin.mmd` | Admin daily loop | 04 |
| 16 | `16-member-no-custom-role.mmd` | Member journey | 04 |
| 17 | `17-member-with-a-custom-role.mmd` | Scoped member journey | 04 |
| 18 | `18-partner-user.mmd` | Partner User journey | 04 |
| 19 | `19-public-visitor-no-account.mmd` | Public visitor paths | 04 |
| 20 | `20-cross-role-one-lead-every-role.mmd` | One lead across every role | 04 |

---

## Building the HTML and PDF

The Markdown is the source. A single self-contained HTML page and a PDF are generated from it.

Install the build dependencies once:

```powershell
cd project-documentation; npm install
```

Then rebuild both outputs whenever the Markdown changes:

```powershell
cd project-documentation; npm run docs
```

Outputs:

- `build/crm-saas-documentation.html` — one page, sidebar navigation, diagrams rendered, works
  offline (Mermaid is inlined, no CDN).
- `build/crm-saas-documentation.pdf` — print-ready A4, ~130 pages, diagrams printed as vector
  content so they stay sharp at any zoom.

For reading the diagrams, the **HTML is the better surface** — a wide flowchart is scaled to the
text column on A4. For a large-format version of any single diagram, open its `.mmd` source in
[Mermaid Live Editor](https://mermaid.live) and export at the size you need.

The PDF step drives the Chrome already installed on the machine via `puppeteer-core`; it does not
download a browser. If Chrome lives somewhere unusual, set `CHROME_PATH` before running:

```powershell
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"; npm run docs
```

---

## Files in this folder

```text
project-documentation/
  README.md                        # this index
  01-system-flow.md                # software flow + diagrams
  02-modules-and-features.md       # module list and features per module
  03-roles-and-permissions.md      # role model + permission matrices
  04-role-flows.md                 # per-role journeys
  05-gap-analysis.md               # built vs original scope
  06-reference-maps.md             # route / table / enum appendix
  SaaS_CRM_Modules.docx            # original scope document, unchanged
  diagrams/                        # generated Mermaid sources + their index
  tools/build-docs.mjs             # Markdown -> HTML -> PDF
  package.json                     # build dependencies only
  .gitignore                       # ignores node_modules/ and build/
  build/                           # generated HTML + PDF (not committed)
```

---

## Keeping this accurate

These documents mirror code. When the code changes, the document that mirrors it should change
with it:

| If you change… | Update… |
|---|---|
| A route or its guards in `backend/src/modules/*/route.ts` | 02 (API surface), 03 (matrix), 06 (route table) |
| `backend/src/lib/company-role-modules.ts` | 03 (module keys, partner subset) |
| `backend/src/middleware/auth.ts` | 01 §2, 03 (access layers) |
| `runtimeTick` in `backend/src/lib/automation-runtime.ts` | 01 §8 |
| A status enum in `backend/src/db/schema.ts` | 01 (lifecycles), 06 (enum list) |
| A screen under `frontend/src/app/dashboard/` | 02 (screens) |
| `frontend/src/components/app-shell.tsx` nav | 03 (UI visibility matrix) |
