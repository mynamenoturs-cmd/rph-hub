# AI Control Center preview boundary

No production deployment. New modules are isolated in experimental/.

- ai-control-center.mjs: role checks, versioned teacher preferences, admin policy, per-job snapshots and transactional attempt reservations.
- cloudflare-ai-control-store.mjs: internal SQLite Durable Object adapter. Configure a new SQLite-backed namespace in a dedicated preview Worker. Use a single named object per school and route only from authenticated server code.
- ai-control-http.mjs: handler for GET/PUT /api/ai/preferences and /api/ai/admin/config. Inject actual bearer authentication and the school's authorized control binding; never accept actor identity, role, or school from JSON. Origin must be the trusted preview UI origin. No direct public Durable Object binding.
- ai-control-panel.html: standalone UI demo using synthetic state. No real login, server data, secrets, API calls or persistent storage.

Run `node tests/ai-control-center.test.mjs` for 23 synthetic checks. The Durable Object adapter and HTTP handler require runtime validation before enabling; no account has been provisioned.

Initial policy is disabled, 30 attempt reservations per school/day and 25 lessons/job, configurable by admin. These are conservative application defaults, not Cloudflare's actual quota or a spending cap. Each permitted fallback costs one attempt. In-flight calls cannot be cancelled by the kill switch; future reservations are blocked after policy changes. Reserve immediately before every actual model request, not after; the current Workflow is NOT yet wired to reserveAttempt. Never authorize fallback from browser-supplied error codes. Persist final job outcomes separately, independently verify timetable and sources and enforce claim ownership. Do not enable production until this wiring and authenticated source resolver pass integration tests.

Use Cloudflare secrets for provider API keys. No credentials are stored in this control object.
Docs: https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
