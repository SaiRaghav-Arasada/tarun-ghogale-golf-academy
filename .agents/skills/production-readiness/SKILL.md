---
name: production-readiness
description: Review and improve the production readiness of this Node.js and React application, including code cleanup, dependency maintenance, reliability, privacy, security boundaries, and release validation.
---

# Production readiness

Use this skill for cleanup, hardening, dependency maintenance, and release reviews. Read `AGENTS.md` and the relevant sections of `docs/TECHNICAL-SPECIFICATION.md` and `docs/OPERATIONS-AND-QA.md` from the repository root. Keep the review proportional to the requested change.

## 1. Establish the baseline

```bash
git status --short
git diff --check
node --version
npm ci
npm run build
npm test
npm audit
```

Node.js 24 or later is required. Record actual results and identify pre-existing failures. If the lockfile needs changes, prefer targeted compatible package upgrades and review the resulting dependency tree. Avoid automatic forced audit fixes. Verify the clean install and build after dependency changes.

## 2. Review the code by responsibility

- Trace normal entry points through `client/src/main.jsx`, `client/src/staff-main.jsx`, `server/start.mjs` and `server/http.mjs`. Inspect imports and call sites before removing code, assets or exports. Preserve existing public routes and compatibility redirects unless the user requests a change.
- Reuse `shared/enquiry.js`, `server/responses.mjs`, the catalog module and the existing data adapters. Keep validation, UI rendering, storage and external integrations in their respective modules.
- Review `scripts/build.mjs`, `Dockerfile`, and `.gcloudignore` and `.dockerignore` together when changing entries, assets or dependencies. Keep the public and staff bundles separate. Ensure the runtime image still includes the required modules and runs as the configured non-root user.
- Check all affected paths for rejected requests, timeouts, missing configuration, retries, and loading or empty states. Preserve the existing behavior for unmodified features.

## 3. Protect the application boundaries

Apply the relevant checks to the feature under review.

| Area | Invariant |
| --- | --- |
| Enquiry submission | Validation happens on the server. A replayed request key returns the original receipt, while a changed payload under the same key is rejected. Older persisted records retain their meaning. |
| Persistence | SQLite migrations preserve existing rows. Firestore transactions protect conflicting operations. Keep cloud data out of ephemeral container storage. |
| Staff access | Every protected action checks the current session and role on the server. Public responses exclude private contact details and internal notes. Suspension and credential reset invalidate the applicable sessions. |
| Booking | Public availability reveals only bookable times. Conflicting requests cannot reserve the same time. Calendar OAuth state and stored credentials remain protected. |
| Email delivery | The worker requires authenticated invocation in production. Keep retry leases, stable message IDs and escaped HTML. Test duplicate requests and failures between external delivery and persistence. |
| Chat | The Caddie drafts an enquiry through the existing ADK tool. Only explicit form submission saves an enquiry. Keep model-output validation, usage limits and fallback behavior. |
| HTTP and browser | Preserve request-size limits, no-store API responses, cookie and origin checks, static-file allowlist, content security policy, HTTPS and service-worker handling of public content. |

Keep credentials and customer data out of source, documentation, logs and release artifacts. Use fictional fixtures and isolated data. Verify the Git exclusions when preparing a release or publishing code.

```bash
git ls-files -ci --exclude-standard
git check-ignore .env data dist node_modules
```

Review newly tracked files, including directories included by source and Docker allowlists. Inspect suspicious matches without displaying secret values. Keep configuration keys in documentation and the actual values in the authorized runtime environment or Secret Manager.

## 4. Verify the change and record evidence

Run the build and full test suite after edits. Add narrowly scoped regression tests when existing tests would miss a failure introduced by the change. Use the [webapp QA skill](../webapp-qa/SKILL.md) for a feature that affects the interface or user workflow, and the [ADK agent development skill](../adk-agent-development/SKILL.md) for model or conversation changes.

Update the affected documentation and change log. Keep local automated tests, browser checks, staged checks and verified production behavior distinct. Report any outstanding defects and verification limits with the impacted functionality. When deployment is part of the authorized task, follow the [Cloud Run deployment skill](../gcp-cloud-run-deploy/SKILL.md) through production verification.
