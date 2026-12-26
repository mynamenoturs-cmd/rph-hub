# AI Provider Manager — isolated test branch

Branch: `test/ai-erph-workflow-pilot`. Do not merge or deploy to production yet.

## What is available
- Portal admin view (test-source code): AI Provider Manager (Pilot). It uses the existing DELIMa Supabase session; it will not show the key form until the Worker confirms admin access.
- Static AI Control Center preview: simulated CRUD, provider testing, switching primary/fallback. Never enter actual keys there.
- In **AI Provider Manager → Jenis sambungan → Custom Endpoint / Base URL sendiri**, type the provider's HTTPS base URL (e.g. `https://provider.example.com/v1`) or its full `/chat/completions` endpoint. The preview normalizes and displays it, but does not contact the host or imply it supports chat. Image-generation endpoints are rejected. In the authenticated portal, a custom URL must match the server's explicit endpoint allowlist before the save button and API key field enable. An endpoint change requires a new key; editing the URL clears any key currently typed.
- Separate Worker + SQLite Durable Object: up to eight external OpenAI-compatible providers, AES-256-GCM encrypted keys (random nonce, AAD bound to ID/revision/endpoint/model), no key retrieval endpoint, transactional revision checking.
- Admin must be in explicit Worker email allowlist and have approved DELIMa access, admin role and an active Supabase session. Server checks current Auth user, authorized_users, profiles and login_sessions. No service role key.
- Each explicit test consumes at most one upstream call, five per Malaysia calendar day, at least 60 seconds apart; a failure also counts. Only a synthetic fixture is used. Both Accuracy and Pedagogical Quality Gates required. No automatic fallback during tests. Retests/edits unselect and disable the configuration until a new pass.
- Provider selection is stored, not wired to actual RPH generation yet. It must later flow into the existing authenticated, server-verified source resolver and per-job budget policy; do not bypass either gate or teacher review.

## Locked bootstrap workflow
Create the isolated Worker only with an explicitly approved **test-branch** commit whose message begins `test(pilot): bootstrap locked provider vault`. The workflow checks the exact isolated name, disabled switches and SQLite migration before deployment. It refuses to overwrite an existing Worker, verifies the disabled subdomain and application lock, and initializes the encryption secret once without printing it. It does not deploy Pages, enable the vault, activate billing or call any provider. A separate `CLOUDFLARE_WORKERS_TOKEN` Action secret is optional; otherwise it uses the existing `CLOUDFLARE_API_TOKEN`. The master secret is not rotated, even on a subsequent explicit bootstrap commit. If the master secret is lost, stored provider keys become unreadable; providers must be re-registered.

## Authenticated standalone pilot portal
The activation workflow builds a minimal DELIMa login + Provider Manager page on the **same isolated Worker**; it does not upload or read the full RPH app or pupil records. A verified fresh Google DELIMa admin session may create its own login session record through existing Supabase RLS, but it cannot re-register revoked sessions. Provider controls mount only after the Worker confirms current allowlist, Auth user, role, access status and active session. The exact portal HTTPS origin is the only allowed origin. The public project configuration refuses service-role keys. The Workflow verifies anonymous access is denied and reverts the Worker to disabled if verification fails.

One-time setup: add the GitHub Actions secret `RPH_VAULT_ADMIN_EMAILS` with the exact authorized DELIMa admin email(s). Optionally add Actions variable `RPH_PROVIDER_APPROVED_ENDPOINTS` with comma-separated exact normalized chat endpoints. Existing public Supabase URL and anon/publishable key are extracted from the verified repository config and set on the locked Worker; no service-role key. Only an explicit test-branch commit beginning `test(pilot): activate authenticated provider vault` runs the activation workflow. It preserves the original encryption secret. Add the exact displayed Worker URL to Supabase Auth → URL Configuration → Redirect URLs; do not change the production Site URL. Sign in as the authorized user, then test one provider with synthetic data. A successful actual login and provider test require the user's account and provider key; CI does not fake these.

## Manual one-time activation alternative (after locked bootstrap)
1. Cloudflare account API token: Account > Workers Scripts > Edit; scope to the account hosting the isolated Worker. Existing Pages Edit token alone does not grant Worker deployment. No production route.
2. Install Agents SDK and Wrangler dependencies in an isolated checkout. The SDK version is the same as the integration CI.
   `npm install --no-save --ignore-scripts --no-audit --no-fund --package-lock=false agents@0.32.0 wrangler@4`
3. Dry-run: `npx wrangler deploy --dry-run --config experimental/provider-vault/wrangler.toml`.
4. Configure a **pilot-only HTTPS origin**, exact Worker endpoint and admin DELIMa emails. The committed Worker config is disabled and has no public hostname. Explicitly configure a dedicated pilot route/hostname (never rph-hub.pages.dev) and set `RPH_PROVIDER_VAULT_ENABLED=1` only after secrets, route and auth are verified. Keep observability disabled; never log request bodies, authorization headers or upstream responses.
5. Set Worker secrets through Cloudflare dashboard / Wrangler secret put, not through Git files or chat:
   - `RPH_PROVIDER_VAULT_MASTER_KEY` — 64 hexadecimal characters from 32 cryptographically random bytes (e.g. `openssl rand -hex 32`). Back up securely: replacing it without migration makes existing credentials unreadable.
   - `SUPABASE_URL` and `SUPABASE_ANON_KEY` — existing project's URL and anon/publishable key.
   - `RPH_VAULT_ADMIN_EMAILS` — comma-separated exact approved DELIMa admin emails.
   - `RPH_PROVIDER_PORTAL_ORIGIN` — exact pilot portal HTTPS origin.
   Additional trusted deployment variable `RPH_PROVIDER_APPROVED_ENDPOINTS` lists exact HTTPS endpoints, comma-separated; no arbitrary proxy endpoints from browser.
6. Add deployment-only meta tag `<meta name="rph-provider-vault-api" content="https://PILOT-WORKER-HOST/api/ai/admin/providers">` inside a **full authenticated test portal** page, never in the static demo preview. The branch loader already mounts the admin UI. Verify actual DELIMa login, RLS access and allowlist, blocked teacher, kicked session, exact origin, real test call, quota, key storage and both gates before enabling a real pilot. No real pupil data should be sent in this flow.
7. After one-time setup the admin can add/change provider and API key directly in the portal without repeated GitHub secrets or redeploy. New endpoint approval remains deployment-controlled for safety: set the exact chat endpoint in the Worker dashboard variable, not the source code; no unapproved host receives a key or request.

External API costs depend on the provider; the app's test allowance is not a provider billing cap. Do not activate a paid Cloudflare plan; verify free-tier eligibility/quotas before deployment. No Hermes, PC or VPS is required for the serverless design.

## JeRouter V2 pilot endpoint
The exact chat endpoint `https://je.jerouter.web.id/v1/chat/completions` is approved by the project owner for the isolated pilot. A guarded test-branch workflow triggered only by an explicit commit beginning `test(pilot): approve exact JeRouter endpoint` appends it to the current Worker allowlist, preserves other approved endpoints and existing secret bindings, and verifies anonymous access is still denied. It does not send any request to JeRouter. Other new domains still need explicit approval. The administrator must sign in and manually configure the actual model ID and key before testing.

### Pilot: AI Generation Center (verified source workflow)

After selecting and saving an enabled, tested primary provider, the allowlisted DELIMa
administrator can choose a date and their own timetable slot, enter the RPT week, and
preview source evidence. This first pilot supports explicit stable single-SK/SP,
single-textbook-page sessions with clean indexed sources. RPT dates must match Group B;
the RPT session ordinal must match the weekly timetable; the DSKP code/focus and textbook
page and literal task must be proven from original indexed source pages. Incomplete,
OCR-only, inferred, stale, unlinked or ambiguous source mappings are blocked.
The actual source gate checks must all pass independently of the stored map confidence
(minimum 95; the existing portal source-match threshold is 85). A teacher must inspect the
source excerpts and specifically authorize sending them to the configured primary endpoint.
No historical RPH examples, personal pupil records, class identifiers, actual teaching date,
or source file names are included in the model context. No automatic fallback/retry.
Generation has an isolated configurable daily pool (default 20 RPH), separate suggestions pool (default 5), and a 3-second minimum start-to-start inference interval and a single in-flight request; preflight uses no AI quota.
Source and provider revision are rechecked at generation, and source text stays locked.
The draft must pass both gates, is displayed for human review, and is **not** written to
the production database, Drive or Google Classroom. No new database schema or changes to
production are necessary for this pilot.

### Pilot: Smart Curriculum Matching and Smart RPH Editor

Selecting a timetable slot searches only the account's indexed RPT for that exact
subject, year and academic year. Explicit Group B date ranges identify the week;
ISO/calendar-week guessing is prohibited. Missing or ambiguous results allow manual
week selection, but the existing server Accuracy Gate independently checks the exact
linked RPT and lesson scope before generation. No AI call or quota is used for matching.

After generation, the teacher may edit phase durations, teacher/pupil actions, formative
assessment, differentiation, PBD method/evidence and existing optional suggestions.
The verified curriculum, textbook references, task IDs and success criterion remain locked.
The server re-resolves the source fingerprint and runs the **same Accuracy and Pedagogical
Quality Gates**, without accessing the provider or consuming inference quota. Rejected
edits do not replace the prior draft. The validated draft can be copied as plain text.
This remains an in-session pilot; no cloud draft persistence, Word/Drive export, classroom
submission, or AI regeneration of individual sections is enabled by this change.

### Pilot: Smart Curriculum Review Center

A deliberately narrow, independently verified review lane is available for the owner's
legacy bulk-draft Lesson Maps awaiting teacher review, with original confidence at least
85 and explicit stable session and route metadata. The production-map threshold remains
unchanged. The review lane verifies the exact RPT row, Group B date, SK/SP and substandard,
single printed/PDF textbook page, literal shared task and indexed document links; it
rejects OCR, unresolved calendar flags, extra SP codes, missing evidence and ambiguity.
It counts explicit consecutive RPT sessions until the next week header. If the week
coverage differs from the actual weekly timetable or has a holiday, only the first
explicit session on the first date is reviewable; no later session is inferred.

Before human approval, the candidate is not a grounded RPH scope (gate score 0).
A teacher can enter objective and success criterion manually or explicitly request an
optional, one-call AI suggestion from the selected tested primary or explicitly chosen fallback provider. Suggestions and full RPH use separate configurable daily pools. A completed suggestion may immediately precede a full RPH. Suggestions
never establish source accuracy. The teacher must confirm the source, goals and precise
date/session. A bounded owner-specific approval (up to 30 records, 30 days) is stored
in the isolated pilot Durable Object, tied to the candidate fingerprint. All generation
and draft edits re-prove the original sources and match the approval. The standard
Accuracy Gate and Pedagogical Quality Gate still run on the final RPH. No production
Lesson Map, timetable, master data, Drive or Classroom record is modified. A source
revision invalidates the pilot approval. Teacher verification remains mandatory.


### AI Usage & Quota Manager (isolated pilot)
The allowlisted administrator can set global daily limits (0–50 full RPH and
0–20 objective/criterion suggestions) and individual provider caps; inherited caps
follow the global settings. Effective remaining quota is the lower of global and
provider remaining allowances. All admins share the isolated vault's usage.
Reservations are atomic before requests, failed attempts count, switching/editing
providers and changing caps do not reset global usage, and midnight Malaysia time
resets both daily pools. Existing shared daily reservations are conservatively
counted as RPH attempts; the old record did not identify their purpose/provider.
Manual review and preflight are free of inference quota. Provider smoke tests
retain their separate 5/day limit. Quotas count requests, not billing or tokens.

### Smart Lesson Mapping 2.0 (isolated pilot)
When a timetable slot has no Lesson Map, or the regular source-review lane cannot
prove the timetable ordinal, the teacher can choose an explicit source session
in the exact RPT Group B week and an adapted teaching purpose (continuation,
reinforcement, remediation or enrichment). The timetable ordinal and selected
RPT ordinal stay distinct. Holiday dates are rejected, holiday notes shown.
No automatic redistribution or invention of extra RPT sessions.

The direct-source lane does not read Lesson Maps or the historical RPH library.
It requires a unique indexed RPT week bounded by the next header, a contiguous
explicit session sequence, one SK/SP and focus, one declared textbook page,
a matching DSKP heading and focus (adjacent previous page permitted), and a
unique matching indexed textbook page with printed page evidence and literal
instruction. Where the RPT merely points to a task, a unique literal textbook
imperative containing the exact focus is required. Unsupported formatting,
multi-page lessons or ambiguous matches remain blocked. Up to four owned
indexed textbooks can be searched; no arbitrary provider-generated evidence.

The selected source session and teaching purpose are part of the approval
fingerprint. The existing teacher review and 30-day pilot approval are mandatory;
the grounded generator still verifies scope and both gates. The provider receives
only approved curriculum excerpts and the teaching purpose, not student records.
The draft/copy records both session ordinals. No Supabase writes or production
changes; no automatic inference on selection.

### Smart AI Request Manager (isolated pilot)
Inference uses a single transactional reservation across suggestion and RPH
requests, including across midnight or browser tabs. Minimum spacing is 3 seconds
from request start; after a completed suggestion the next RPH may start immediately.
A 180-second recovery lease exceeds the 90-second provider transport timeout.
Only the reservation owner can release its lease; a stale result cannot clear
a successor or be returned as a valid draft. Failed attempts still count; no automatic
retry or batch generation. The provider smoke-test limit and cooldown are unchanged.

The authenticated status endpoint exposes only current quota and eligible configured
provider metadata. The preview displays remaining wait and polls status if another
request is running. It enables manual generation after wait or failure without
requiring renewed source review unless settings or sources change. A fallback can
be explicitly selected per request, with new consent; both global and actual-provider
quota remain enforced. This never changes the saved primary provider, adds a key,
or auto-sends evidence to a second provider. All actual requests revalidate source
proof, consent and both gates. Batch/weekly submission is not enabled in this pilot.
