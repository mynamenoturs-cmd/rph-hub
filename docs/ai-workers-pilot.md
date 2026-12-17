# RPH Hub AI provider pilot

This branch does not change production Pages, the existing FUSION edit bridge, Supabase, Drive or Classroom. It contains a server-side Workers AI adapter that is disabled by default and uses the existing source-grounded engine. Historical RPH is not passed to the model.

## Local tests (Node.js 20+)

```sh
node tests/ai-source-grounded.test.mjs
node tests/ai-weekly-rph.test.mjs
node tests/rph-library-quality-gate.test.mjs
node tests/ai-workers-model.test.mjs
```

## Optional real inference (one request)

Only with explicit permission to consume Workers AI quota or incur charges. Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN locally via a secure environment mechanism. Use a narrowly scoped token for Workers AI; never commit or paste it into source, URLs or browser code. Then run:

```sh
RPH_AI_SMOKE=1 node scripts/ai-workers-smoke.mjs
```

Without RPH_AI_SMOKE=1 the script exits without network access. The fixture is entirely synthetic, including standard codes and page number. It is not suitable for classroom use. Output must pass the existing structural validation and remains an unapproved draft. One successful inference is not proof of curriculum or pedagogical accuracy.

For eventual Pages integration, use a preview-only AI binding named AI, with server-side authorization and canonical source resolution. Do not expose a public endpoint accepting client-asserted verified flags. No production changes until approved. The trusted adapter must omit personal data embedded in source excerpts; field whitelisting alone is not a complete privacy safeguard.

Official docs:
- https://developers.cloudflare.com/workers-ai/features/json-mode/
- https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/
- https://developers.cloudflare.com/pages/functions/bindings/
