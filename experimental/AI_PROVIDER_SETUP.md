# RPH Hub AI — Connect a provider (test branch only)

Use a server-side OpenAI-compatible Chat Completions API. No locally running agent, PC or VPS is required.

## Configure one external provider slot

In GitHub → Settings → Secrets and variables → Actions:

| Type | Name | Value |
|---|---|---|
| Variable | RPH_CUSTOM_AI_ENDPOINT | HTTPS Base URL or full /chat/completions endpoint |
| Variable | RPH_CUSTOM_AI_MODEL | Exact model ID issued by provider |
| Secret | RPH_CUSTOM_AI_API_KEY | API key supplied by provider |

For the two variables, GitHub Secrets with the same name are also accepted if the variables are empty. Never put a live API key in source code, browser storage, the static preview, a pull request, public chat or model prompt.

Examples (verify model availability and quota with your provider):
- Gemini: https://generativelanguage.googleapis.com/v1beta/openai ; gemini-4-hydrogen
- DeepSeek: https://api.deepseek.com ; deepseek-flash
- OpenRouter: https://openrouter.ai/api/v1 ; select an exact model slug from the account
- Other providers: HTTPS Base URL and exact model ID; the endpoint must accept OpenAI-compatible JSON object Chat Completions, token limit and temperature. Some reasoning-only models may need an additional adapter.

The server normalizes the URL, disables HTTP and redirects, uses a server-approved exact endpoint, strips teacher/class metadata from the model context, and never returns the key in the provider catalog. Direct DeepSeek uses bounded non-thinking mode; direct Gemini uses low reasoning effort. These settings are for a pilot, not a promise of a particular provider's quota or output quality.

## Smoke comparison

After saving configuration tell the RPH Hub maintainer to run one provider smoke. The dedicated workflow is only triggered by a test-branch push that changes the request marker with a commit message beginning `test(pilot): run custom provider once`. One outbound call is allowed in that workflow's first attempt. Reruns, ordinary pushes and missing config do not trigger paid inference. Run again only with explicit authorization and a new request marker revision.

This compares a new provider using exactly the previous synthetic addition fixture, the same education skills, source-only Accuracy Gate, and Pedagogical Quality Gate. No real teacher records or actual curriculum are sent. A passing result is a **draft for teacher review**, not a verified official RPH. The real application source resolver, authentication and live job handling are separate remaining work.

## Later server deployment

Configure the same three names in the isolated Worker environment, with API key stored as a Worker secret. Keep generation disabled until the admin explicitly selects a configured provider and authorizes use of school source data. No provider is automatically selected as fallback after a quality rejection. The browser preview is a demonstration, not a credential entry surface.
