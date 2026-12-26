# Operations and QA

Upload a portrait fixture, move focus with the keyboard, edit it again, publish and check the gallery image position after a fresh load. Check that enlarging the image retains the entire frame.

Click Show slots for an empty day, then a day with a saved slot. Verify both results and the requested dates. With a simulated Google connection, compare free times to the visitor view. Simulate a provider failure and verify the error appears while saved bookings stay accessible.

## Staff regression checks

In a temporary database, upload a hidden JPEG. Filter Photos by Hidden, verify the thumbnail before expanding the row and confirm the visitor album excludes the ID. Check that the public image returns 404. Publish, verify public access, then hide again. Sign out and check the staff preview returns 401. Repeat with a bundled photo and check the slideshow. Save an enquiry after loading older records and check the note and page position. Publish a one-off time beyond the first week and check the date range. Save program text with blank duration. Change a fixture sender and then edit only recipients.

## Local setup

From the project directory with Node.js 24 or later:

```sh
npm ci
npm run build
npm test
npm audit
npm start
```

Open [the local site](http://localhost:4000/). Use `npm run dev` to rebuild after edits. The first startup creates and seeds the local database. To avoid real email or existing enquiry data during QA, use a temporary SQLite path and set `ENQUIRY_EMAIL_TO` to an empty string in the process environment.

```sh
academy_qa=$(mktemp -d)
PORT=4142 ACADEMY_DB="$academy_qa/academy.sqlite" ENQUIRY_EMAIL_TO='' npm start
```

## Configuration reference

| Setting | Use |
| --- | --- |
| `PORT` | Website HTTP port. Local default 4000. Cloud Run supplies its assigned port. |
| `HOST` | Address to bind. Local default 127.0.0.1. Cloud Run uses 0.0.0.0. |
| `ACADEMY_DB` | Local SQLite file override. |
| `ACADEMY_FIRESTORE_DATABASE` | Cloud database ID. The public service requires this when running on Cloud Run. |
| `ACADEMY_SETTINGS_KEY` | Base64-encoded 32-byte key used to encrypt private settings, including Google OAuth credentials and tokens. Preserve it across releases. |
| `ACADEMY_GOOGLE_CLIENT_ID` | Google OAuth Web client ID. Optional default on the website service. A Power Admin or owner can stage a replacement in the dashboard. |
| `ACADEMY_GOOGLE_CLIENT_SECRET` | Google OAuth Web client secret. Configure as a Cloud Run Secret Manager reference on the website service. |
| `ACADEMY_PUBLIC_ORIGIN` | Registered Cloud Run origin used for staff sign-in and OAuth callbacks. |
| `ACADEMY_PUBLIC_ALIAS` | Optional public Cloud Run hostname. Staff sign-in on this hostname redirects to the registered origin. |
| `ACADEMY_GOOGLE_VERIFICATION_FILE` | Optional Search Console ownership filename from Google's HTML file method. Configure it on the website service and keep it across releases so ownership can be rechecked. |
| `ACADEMY_CADDIE_PROJECT` | Optional Google Cloud project ID for the TypeScript ADK agent and Gemini 3.1 Flash-Lite. Enable the Vertex AI API and grant model inference access to the runtime identity. The Caddie links to the enquiry form when model replies are unavailable. The browser allows eight model requests per open chat, with shared caps of 1,500 per UTC calendar month and 10 per minute. |
| `ENQUIRY_EMAIL_TO` | Notice recipient. |
| `SMTP_HOST` | Mail provider hostname. Existing cloud deploy script uses Gmail. |
| `SMTP_PORT` | Defaults to 587 with STARTTLS. Use 465 for implicit TLS when supported. |
| `SMTP_USER` | Mail provider account username. |
| `SMTP_PASSWORD` | Mail provider credential. Set through an ignored local environment file or cloud Secret Manager. |
| `SMTP_FROM` | Optional sender address authorized by the mail provider. |
| `ACADEMY_REGION` | Cloud deployment region override. Defaults to asia-south1. |

The cloud release script binds `golf-academy-smtp-password` to the private worker. The default recipient in the script is the configured academy owner mailbox. Configure the Google OAuth client ID and secret on the public website service once; after that administrators use the single Calendar button. No credentials belong in docs, source archives, screenshots, or shared logs.

## Production release

The [Cloud Run deployment skill](../.agents/skills/gcp-cloud-run-deploy/SKILL.md) provides a reusable release procedure with placeholders for installation-specific values.

| Resource | Current identity |
| --- | --- |
| Google Cloud project | `tarun-ghogale-golf-academy` |
| Region | `asia-south1` |
| Public Cloud Run service | `golf-academy` |
| Private Cloud Run service | `golf-academy-email` |
| Firestore database and collection | `golf-academy` / `academy-enquiries` |
| Cloud Scheduler job | `golf-academy-email` |
| Artifact Registry repository created by source deploy | `cloud-run-source-deploy` |

1. Run the local tests and confirm the affected documentation matches the code.
2. Use an authenticated Cloud Shell or Google Cloud CLI with access to the project. Check the active project and billing status.
3. Upload an allowlisted archive if using Cloud Shell. The deployment script itself must be available in the shell. Include the Dockerfile, manifests, build script, application source and assets, shared modules, schema and catalog. Inspect the archive before upload.
4. From the source directory run the deployment script. Keep its exit status and service revisions as release evidence.

```sh
gcloud config get-value project
gcloud billing projects describe tarun-ghogale-golf-academy --format='value(billingEnabled)'
bash scripts/deploy-gcp.sh tarun-ghogale-golf-academy
```

5. Confirm both Cloud Run services are ready. The script deploys the website, resolves its image digest, deploys the email worker from that image, then configures its scheduler target and the public site.
6. Verify the public site over HTTPS and the email worker's authentication boundary. Submit a labeled test only when authorized to send a notification to the configured inbox. Use fictitious contact data.
7. Check the Firestore receipt and, when possible, the delivered email. Log its reference and verified rollout in the change log without including visitor data or credentials.

[Production homepage](https://tarun-golf.cloud.run/)

The public address is attached to the existing Cloud Run service as a custom URL. Keep the original service endpoint enabled for existing links, staff sign-in and the registered OAuth callback. The public alias uses the same website and booking data, and /admin on that alias redirects to the original endpoint.

To inspect the mapping, run the following command.

    gcloud beta run domain-mappings describe --domain=tarun-golf.cloud.run --region=asia-south1 --project=tarun-ghogale-golf-academy

### Routine releases

For an existing installation, deploy the website with the existing build identity and a temporary staging tag. Verify the tagged site. When the release changes shared modules, persistence or the worker, deploy the private worker from the same image digest and verify compatibility before promotion. For website-only presentation changes, the existing worker may continue serving. Preserve the configured identities, settings, secret references and scheduler. Promote the verified revisions and remove the staging tag. Use the full deployment script when provisioning the infrastructure.

Check the website root, admin entry, public program and album APIs, privacy page and a video byte range. Confirm that the public page loads the public bundles, the admin page loads the staff bundles, and the private worker denies unauthenticated requests.

### Revision checks

```sh
gcloud run services describe golf-academy --region=asia-south1 --project=tarun-ghogale-golf-academy --format='value(status.latestReadyRevisionName)'
gcloud run services describe golf-academy-email --region=asia-south1 --project=tarun-ghogale-golf-academy --format='value(status.latestReadyRevisionName)'
gcloud scheduler jobs describe golf-academy-email --location=asia-south1 --project=tarun-ghogale-golf-academy --format='yaml(state,schedule)'
```

If a release needs to be reversed, identify the previous known-good revisions for both services before changing traffic. Reusing an older website and worker can hide information added by a newer template, so verify pending enquiries after rollback. Preserve the Firestore data when restoring releases.

## QA cases

| Case | Check |
| --- | --- |
| Landing page | Verify the first screen shows the introduction, booking action and original lead photo. Verify the About Me biography on Home and direct visits and refresh on Programs, Gallery and Contact Us. Verify horizontal desktop navigation and the collapsible left menu, including full-width content when closed, touch navigation, outside dismissal, Escape, short viewports and focus return to Menu after booking. Open an old homepage section link and verify it redirects to the corresponding page. |
| Typography | Main title and section headings remain proportionate at narrow and wide widths. Buttons still fit and display clearly. |
| Program details | Each of the three cards opens the correct image. Compare the visible frame with the source image, including its edges, and ensure the description is reachable by scrolling. |
| Lesson finder | Try a new golfer choosing to get started, someone interested in private coaching, and a group. Check the three corresponding suggestions and editable form selections. |
| Putting | Each hole is solvable. Try short, long and off-line misses. Check the score, advancement, replay, touch controls and reduced motion. |
| Enquiry | A valid submission returns a reference. Invalid email, phone, or questionnaire choices show feedback. A network retry preserves entered details in the open form. |
| Enquiry time selection | Enable discussion booking, choose a displayed date and time before submitting, and verify the selected time is included in the receipt. Unavailable times must not be selectable. If Calendar is disconnected, submit an enquiry without a time. |
| Migration and deduplication | An older record survives opening the database. Replaying the same request returns its original reference. A changed submission with the same key returns 409. |
| Email content | HTML and plain text render the same information. Form text is escaped in HTML. The note preserves line breaks. Reply addresses the visitor. |
| Static access | Public images and fonts respond, the cursor returns SVG, and local data files are not available through HTTP. |
| Installable web app | From the HTTPS homepage, open **Install web app** and check the platform instructions. In Chromium confirm the manifest, icons and worker load. After worker activation, simulate an offline reload and confirm the reconnect screen appears. Restore connectivity and use **Try again** to return to the homepage. Check that staff sign-in and booking data still use the network. |
| Lesson Caddie | Check desktop and phone widths. Verify a visitor can switch to the form after one message, browse without contact prompts, ask for fees without a quoted price, correct a group size, skip an uncertain goal and review a matching program with only supplied details. Check a translated contact-only turn after a coaching question. Confirm review alone creates no record. Ask where a beginner should start and reply “Own” in English. Repeat with Hindi or Marathi, supply fictitious contact details in separate turns and check that the chat keeps its language for contact-only replies. Verify the editable review is prefilled, shows no calendar, and creates no enquiry until **Send lesson enquiry**. Verify actual submission in a test environment. |
| Production delivery | Confirm the scheduler is enabled, the worker requires authentication, and a labeled test appears in both Firestore and the configured inbox. |

## Troubleshooting

| Symptom | What to inspect |
| --- | --- |
| Blank page or stale display | Check HTTP status for the app bundles, the ready Cloud Run revision, and the browser's network and console panels. Reload the preview after rebuilding. |
| Program filter never loads | Check `GET /api/programs`. The site allows retry after a request failure or timeout. |
| Enquiry saved with no alert | Find the receipt in Firestore or SQLite. Check `sent_at`, the next attempt time, scheduler activity, and generic worker errors. Confirm SMTP account permissions and the enabled secret version. |
| Local enquiry emails disabled | Check spacing and presence of the configured mail variables. The local queue accepts enquiries before SMTP is enabled. |
| Cloud service fails to start | Check the Cloud Run revision logs and `ACADEMY_FIRESTORE_DATABASE` environment field. The worker also requires its SMTP configuration. |
| Cloud Shell loses connection | Reconnect or open a fresh Cloud Shell tab for the academy project. Verify the prompt accepts a read-only command before submitting a release. |
| Need to review a local record | Use the same `ACADEMY_DB` as the running site with `npm run enquiries -- show REF`. For production use the Cloud Console Firestore view. |

## Staff setup and checks

The deploy script creates and retains `golf-academy-settings-key` in Secret Manager. It grants access to the existing website and worker identities so they can encrypt and decrypt application settings. The SMTP secret remains scoped to the worker. Local staff enrollment needs `ACADEMY_SETTINGS_KEY`, a base64-encoded 32-byte random key, plus functioning SMTP environment variables. Keep the same private key if reusing the SQLite database.

After publishing, open `/admin` and verify the unauthenticated API returns 401 for staff data. Check that `/api/slots` and `/api/album` are public, and confirm the private worker requires Cloud Run authentication. Satwik then requests staff access using the owner address, verifies the code and chooses the password privately. Configure the OAuth Web client ID and secret as Cloud Run runtime configuration and register the exact callback URI above. A Power Admin or the owner then uses **Connect Google Calendar**, chooses the desired Google account and approves the requested access. Test the enquiry time selection on phone and desktop. Verify a busy calendar period is not offered and a labeled test appointment appears on the host calendar and sends an invite. For account-role checks or automated test mail, use an isolated environment and fictitious addresses.

Automated tests exercise protected routes, owner enrollment and promotion, suspension, reset delivery state, competing booking reservations, retry behavior, calendar OAuth and scope validation, photo visibility, enquiry email formatting and encrypted settings.

For calendar handover QA, use two fictitious administrators and calendars. Confirm regular Admin routes return 403 for calendar, Google app, mail and staff access. Stage another client and abandon consent to check that the original calendar remains active. Complete consent and confirm an old booking remains reserved and can be cancelled on its original calendar. Check notice delivery to the other Power Admins and owner through the private mail worker. Keep the retired Google authorization until its bookings have been handled.

For UI regression checks, use a temporary database and fictitious staff accounts. Check 320–1440 px and a phone viewport in Chromium and WebKit. Verify gallery and program images, keyboard focus after closing mobile navigation dialogs, contrast, and touch targets. Simulate a booked-only calendar response, a slot taken before submission, a failed staff panel load, and a retry. Confirm a successful local booking appears on both the visitor receipt and the staff record. Keep production smoke checks read-only unless a live booking or email test is authorized.
