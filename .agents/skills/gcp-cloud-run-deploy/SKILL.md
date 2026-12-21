---
name: gcp-cloud-run-deploy
description: Deploy the Node.js and React application in this repository to Google Cloud Run. Use for first-time provisioning, staged releases of an existing website or email worker, production verification, and revision rollback.
---

# Deploy to Google Cloud Run

The application builds a React client and Node.js server into one container using `Dockerfile`. Cloud Run hosts the public website and a private email worker. Firestore stores application data, Secret Manager stores credentials and the settings encryption key, and Cloud Scheduler invokes the worker using an OIDC identity.

Follow the steps for the requested environment. Replace example values with the actual deployment configuration obtained from the authorized operator or existing service. Keep personal names, email addresses, customer records, credentials, real project identifiers, and production URLs out of this skill and any example release logs.

## 1. Prepare and test the release locally

From the repository root, use Node.js 24 or later.

```bash
git status --short
git diff --check
npm ci
npm run build
npm test
```

Check the relevant desktop and mobile flows using an isolated SQLite database. For local QA, disable notification delivery and use fictitious contact details.

```bash
qa_dir=$(mktemp -d)
PORT=4142 ACADEMY_DB="$qa_dir/academy.sqlite" ACADEMY_FIRESTORE_DATABASE='' \
  ACADEMY_SETTINGS_KEY='' ENQUIRY_EMAIL_TO='' npm start
```

Open `http://localhost:4142/`, check the affected routes, then stop the server. The production build generates separate `app.js` and `staff.js` bundles in `dist/`. Fix failing checks before deployment.

## 2. Authenticate and establish the target

Use an authenticated Google Cloud CLI locally or [Google Cloud Shell](https://shell.cloud.google.com/). Sign in through Google's normal login flow if required. Do not copy authentication tokens or service-account key files between environments.

Run these examples in Bash. Set the variables privately from the intended target. The resource names below are the defaults used by this application's provisioning script.

```bash
PROJECT_ID='your-project-id'
REGION='asia-south1'
WEB_SERVICE='golf-academy'
MAIL_SERVICE='golf-academy-email'
BUILD_SA_NAME='golf-academy-build'
BUILD_SA="$BUILD_SA_NAME@$PROJECT_ID.iam.gserviceaccount.com"

gcloud config get-value project
gcloud billing projects describe "$PROJECT_ID" --format='value(billingEnabled)'
gcloud run services list --project="$PROJECT_ID" --region="$REGION" --format='table(metadata.name,status.latestReadyRevisionName)'
```

Billing must be enabled. Check that the deployer has access to Cloud Run, Cloud Build and the configured service identities. Provisioning additionally requires permission to configure Firestore, Secret Manager, Scheduler, API enablement and IAM. Stop if the target is ambiguous or authorization is missing.

For an existing service, capture the traffic allocations for rollback and review its current runtime and build service identities. Keep existing environment variables, secret references, runtime settings, domain mappings and authentication configuration. Avoid dumping full service configuration into shared logs because it can contain personal information.

```bash
gcloud run services describe "$WEB_SERVICE" --project="$PROJECT_ID" --region="$REGION" --format='yaml(status.traffic)'
gcloud run services describe "$MAIL_SERVICE" --project="$PROJECT_ID" --region="$REGION" --format='yaml(status.traffic)'
```

## 3. Transfer reviewed source into the deployment environment

With local authenticated gcloud, deploy from the reviewed repository checkout. With Cloud Shell, clone an accessible repository at the intended commit or upload a source archive. The upload method also works for reviewed local changes that have not yet been committed.

Create an archive from the local repository root using the application's `.gcloudignore` allowlist. Include the provisioning script separately when needed in Cloud Shell. Review the file listing and exclude private configuration, local databases, dependency directories, generated output and unrelated files from the archive.

```bash
release_dir=$(mktemp -d)
archive="$release_dir/release.tar.gz"
tar -czf "$archive" .gcloudignore .dockerignore Dockerfile \
  package.json package-lock.json client server shared database \
  scripts/build.mjs scripts/deploy-gcp.sh
tar -tzf "$archive"
openssl dgst -sha256 "$archive"
```

In Cloud Shell, use **More → Upload file** and select the archive. Compare its SHA-256 digest with the local digest, then extract into a new directory. If Cloud Shell disconnects, reconnect and verify the previous operation's result before retrying.

```bash
openssl dgst -sha256 release.tar.gz
source_dir=$(mktemp -d)
tar -xzf release.tar.gz -C "$source_dir"
cd "$source_dir"
```

The Dockerfile builds with the lockfile inside Cloud Build. No local `node_modules`, `dist`, runtime database or credential files need to be uploaded. Check `.gcloudignore` and `.dockerignore` before every release if the source layout changes.

## 4. Provision infrastructure for a new installation

Skip this step for routine updates to an existing installation. Review `scripts/deploy-gcp.sh` before running it. Its onboarding configuration includes a fixed owner address in `server/staff-auth.mjs`. For a new independent installation, configure the intended owner and explicitly set the notification recipient and SMTP sender before provisioning. Never reuse another installation's account details.

Enable Secret Manager and create the application's SMTP password secret using the authorized provider's credential. Enter it directly in Secret Manager rather than saving it in a file, command argument or shell history. The script requires an enabled version of `golf-academy-smtp-password`.

Supply the actual `NOTICE_RECIPIENT` and `MAIL_SENDER` through the private shell environment. The script's default mail configuration is specific to its existing installation, so explicit values are required when reusing it elsewhere.

```bash
: "${NOTICE_RECIPIENT:?Set the authorized notice recipient privately}"
: "${MAIL_SENDER:?Set the authorized SMTP sender privately}"
ENQUIRY_EMAIL_TO="$NOTICE_RECIPIENT" SMTP_USER="$MAIL_SENDER" \
  ACADEMY_REGION="$REGION" bash scripts/deploy-gcp.sh "$PROJECT_ID"
```

The current script enables the required APIs, creates the named Firestore database if absent, assigns purpose-specific service accounts, creates `golf-academy-settings-key` if absent and configures the Cloud Run services and Scheduler. It makes the website public and the worker IAM-protected. Do not regenerate the settings key on an existing installation because credentials already stored in Firestore are encrypted with it.

For optional Google Calendar and Caddie functionality, configure the website's OAuth client and exact callback URI, and set `ACADEMY_CADDIE_PROJECT` with Vertex AI enabled and inference permissions for the website runtime identity. Preserve the existing public origin and alias. These are installation-specific settings and should be stored through runtime configuration and Secret Manager where appropriate. Verify the installation using step 7.

## 5. Stage a new website revision without production traffic

For an existing installation, use the source checkout prepared in step 3. The command updates the container while retaining the existing service configuration. Use the currently configured build service account, or resolve the appropriate identity before deploying. Use a fresh temporary tag for each release.

```bash
TAG="release-check-$(date +%Y%m%d%H%M%S)"
gcloud run deploy "$WEB_SERVICE" \
  --project="$PROJECT_ID" --region="$REGION" --source=. \
  --build-service-account="projects/$PROJECT_ID/serviceAccounts/$BUILD_SA" \
  --no-traffic --tag="$TAG" --quiet

gcloud run services describe "$WEB_SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --format='yaml(status.latestReadyRevisionName,status.traffic)'
```

Record the ready revision and tagged URL from the deployment output, set `WEB_REVISION` and `STAGE_URL` to those values, and confirm the new revision has zero normal production traffic. The tagged URL connects directly to that revision and may use production data, so keep staging checks read-only by default. Run the checks in step 7 before promotion.

## 6. Stage the email worker when its code changes

For a website-only presentation change, the previously deployed worker can continue serving. When changes affect shared modules, the worker, persistence or notification behavior, stage the worker from the exact tested website image digest. Preserve the existing worker's command (`node`), argument (`server/cloud-email.mjs`), runtime service identity, IAM restriction, secret references and scheduler configuration.

```bash
IMAGE=$(gcloud run revisions describe "$WEB_REVISION" --project="$PROJECT_ID" \
  --region="$REGION" --format='value(status.imageDigest)')
test -n "$IMAGE" || exit 1
gcloud run deploy "$MAIL_SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --image="$IMAGE" --no-traffic --tag="$TAG" --quiet
gcloud run services describe "$MAIL_SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --format='yaml(status.latestReadyRevisionName,status.traffic)'
```

Record the ready worker revision as `MAIL_REVISION` and its tagged URL as `MAIL_STAGE_URL`. Verify the worker denies unauthenticated requests before promoting it. Review compatibility of the new website and worker with the existing data and each other so the promotion sequence does not lose or duplicate queued work.

## 7. Verify the staged release

Set `CHECK_URL` to the tagged website URL (or the existing public HTTPS URL during final validation). Use a URL without a trailing slash.

```bash
for path in / /programs /gallery /contact /privacy /admin /api/programs /api/album /api/slots; do
  curl -fsSL -o /dev/null "$CHECK_URL$path" || exit 1
done
curl -sS -o /dev/null -w '%{http_code}\n' "$CHECK_URL/api/staff/enquiries"
curl -sS -o /dev/null -w '%{http_code}\n' -H 'Range: bytes=0-1023' "$CHECK_URL/assets/first-tee.mp4"
```

Expect HTTP 401 from the protected staff API for an unauthenticated visitor and 206 for the media range. Check redirects, public page content and bundle loading. From the locally built checkout, compare the served assets against the release build.

```bash
set -o pipefail
for asset in app.js app.css staff.js staff.css; do
  curl -fsS "$CHECK_URL/$asset" | cmp - "dist/$asset" || exit 1
done
```

Test the affected user flows in a browser at desktop, phone and narrow phone widths. Confirm the booking dialog, link navigation and responsive layout as applicable. Confirm that HTTPS works on the actual public URL without disabling certificate validation.

For a staged worker, set `CHECK_MAIL_URL` to its tagged URL and check the access boundary. An authenticated GET returns 404 because the worker accepts only POST at `/deliver`. An unauthenticated GET must be denied by Cloud Run (401 or 403).

```bash
curl -sS -o /dev/null -w '%{http_code}\n' "$CHECK_MAIL_URL/deliver"
```

If the active account already has permission to invoke the worker, verify its read-only authenticated response too. Keep the generated identity token out of terminal traces and logs.

```bash
curl -sS -o /dev/null -w '%{http_code}\n' \
  -H "Authorization: Bearer $(gcloud auth print-identity-token)" \
  "$CHECK_MAIL_URL/deliver"
```

Do not invoke `/deliver` with an authenticated POST during a read-only smoke check, because it can send queued emails. Check readiness and Scheduler status instead. Use an isolated test environment for actual submission and delivery checks unless the operator explicitly authorizes a production test.

## 8. Promote verified revisions and verify production

Only move traffic when the requested rollout is authorized and staging has passed. Use the specific revision names recorded above. The following examples assume the intended rollout is 100%.

```bash
gcloud run services update-traffic "$WEB_SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --to-revisions="$WEB_REVISION=100" --remove-tags="$TAG" --quiet
```

If the worker was staged, promote its verified revision in the compatible order established in step 6.

```bash
gcloud run services update-traffic "$MAIL_SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --to-revisions="$MAIL_REVISION=100" --remove-tags="$TAG" --quiet
```

Confirm the expected allocations and scheduler configuration.

```bash
gcloud run services describe "$WEB_SERVICE" --project="$PROJECT_ID" --region="$REGION" --format='yaml(status.traffic)'
gcloud run services describe "$MAIL_SERVICE" --project="$PROJECT_ID" --region="$REGION" --format='yaml(status.traffic)'
gcloud scheduler jobs describe "$MAIL_SERVICE" --project="$PROJECT_ID" --location="$REGION" --format='yaml(state,schedule)'
```

Repeat step 7 against the public site and the private worker's normal URL. Record the local test result, staged checks, promoted revision and actual production checks separately in `docs/CHANGELOG.md`. If deployment is pending, record that explicitly in `docs/PLANNED-FEATURES.md`. Never claim that production changed before verifying traffic and the public endpoint.

## 9. Roll back if a release is unhealthy

Use previously captured known-good revisions and traffic allocations. Example for a previous single-revision website release.

```bash
gcloud run services update-traffic "$WEB_SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --to-revisions="$PREVIOUS_WEB_REVISION=100" --quiet
```

If necessary, restore the compatible prior worker revision using its service name and previous revision. Remove any failed release's temporary tags when safe. Preserve Firestore, Secret Manager, scheduler configuration and domain mappings. Re-run the production smoke checks and verify queued work remains intact. If data compatibility prevents safe rollback, diagnose the failure before changing traffic.

## References

- [Cloud Run source deployment](https://docs.cloud.google.com/run/docs/deploying-source-code)
- [Cloud Build service account configuration](https://docs.cloud.google.com/run/docs/configuring/services/build-service-account)
- [Cloud Run traffic management and rollback](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)
- [Cloud Run service identity](https://docs.cloud.google.com/run/docs/securing/service-identity)
- [Cloud Run authenticated service checks](https://docs.cloud.google.com/run/docs/authenticating/developers)
