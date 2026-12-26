# Serverless Education Agent pilot

The existing Pages site and FUSION editor are unchanged. This is a separate, opt-in Worker-side integration using the official Cloudflare Agents skills catalog, not a Hermes installation or a new autonomous agent framework.

## Components

- `education-skills.mjs`: eight versioned skills using the SDK manifest format, the code-based equivalent of SKILL.md. No executable scripts.
- `cloudflare-education-catalog.mjs`: official Agents SDK catalog source.
- `rph-education-agent.mjs`: deterministic selection, one model request normally, optional single approved fallback on known availability errors.
- `serverless-education-runtime.mjs`: composes the catalog, source-grounded engine, existing Workers AI adapter and weekly generator.

## Testing

Run the dependency-free synthetic checks with Node.js:
```sh
node tests/rph-education-agent.test.mjs
```
In an isolated checkout only, install the official `agents` package, pin the tested version in a lockfile, and run:
```sh
node scripts/check-education-sdk.mjs
```
The SDK smoke test does not call a model. The existing opt-in Workers AI smoke script is separate and consumes quota. Do not deploy the root Pages project just to run these tests.

## Next integration boundary

Create a dedicated preview Worker, with an AI binding and RPH_EDUCATION_PILOT=1 only after configuration approval. Connect a server-authorized source resolver to the existing RPH Hub, with explicit authorization per teacher/session and no client-controlled verification flags. No browser secrets, no old library examples. Review source excerpts for personal data before transmission. Custom providers are injected server-side via approvedProviders; implement and validate each adapter and its data retention terms before enabling. Never accept arbitrary API URLs or model selection directly from an untrusted browser.

Workflows will checkpoint each exact timetable lesson independently, preserving drafts and per-session failures. Use durable job IDs scoped to the authenticated teacher, bounded inference attempts and persisted results. Do not place credentials in Workflow params. No automatic Drive upload or Classroom submission. This release does not yet instantiate a Durable Object or Workflow, persist teacher memory or deploy a Worker. The default profile remains compact, balanced, PAK21 and differentiated learning; source-only policy and teacher approval are unchanged.

Official docs:
- https://developers.cloudflare.com/agents/skills/
- https://developers.cloudflare.com/agents/skills/sources/code/
- https://developers.cloudflare.com/agents/concepts/workflows/
