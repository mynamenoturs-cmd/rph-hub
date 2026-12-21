# Custom provider and durable weekly pilot

Only in test/ai-erph-workflow-pilot. No production route, billing setting or deployment is changed.

## Test
```sh
node tests/ai-custom-durable.test.mjs
```
The 22 synthetic checks cover API response format, endpoint allowlist, source gate, per-lesson outcomes and checkpoint replay.

## Preview configuration (not provisioned)
Install and pin the verified Agents SDK version in an isolated Worker project, and validate scripts/check-education-sdk.mjs first. Bind RphWeeklyWorkflow to a dedicated preview workflow. Set RPH_EDUCATION_PILOT=1 only in that preview. Bind AI for Workers AI; or configure RPH_AI_PRIMARY=custom, RPH_CUSTOM_AI_ENDPOINT (full HTTPS chat/completions URL), RPH_CUSTOM_AI_APPROVED_ENDPOINT (independently approved exact endpoint), RPH_CUSTOM_AI_MODEL, and RPH_CUSTOM_AI_KEY as a server secret. Review provider privacy terms and actual endpoint ownership; an allowlist is not a DNS trust guarantee. Never use client-supplied URLs. No automatic fallback in this Workflow.

## Required trusted service binding: RPH_JOB_SERVICE
The following service contract is not yet implemented:
- load-job: authorized immutable job snapshot with teacherId and timetable input; authenticated creation and owner-scoped lookup.
- resolve-scope: revalidate owner, exact timetable lesson, calendar revision, RPT/DSKP/textbook and source integrity; sanitize excerpts for personal data.
- claim-lesson: atomic claim keyed by jobId and lessonId, verify teacher ownership; return CLAIMED once, IN_PROGRESS or COMPLETED with terminal outcome. Prevent concurrent generation and stale writes.
- save-outcome: idempotent terminal write with ownership and claim validation. Never overwrite an existing terminal draft with an uncertain replay. An active claim must not be replaced by a concurrent runner.
- finish-job: idempotent finalization, persisted counts and owner-scoped readback.

The Workflow receives only jobId. No provider secrets in workflow params. Limit 60 lessons per job initially. Validate free-plan limits (subrequests, storage, AI quota and retention) before live rollout; a job of this size may require splitting for the selected plan. Persist results outside transient Workflow history. Inference steps disable automatic retries, while persistence retries require idempotency. Interrupted requests can be uncertain; exact-once billing cannot be guaranteed. No real AI requests, Drive upload, submission or UI integration yet.

Official documentation: https://developers.cloudflare.com/workflows/build/workers-api/ and https://developers.cloudflare.com/workflows/build/rules-of-workflows/
