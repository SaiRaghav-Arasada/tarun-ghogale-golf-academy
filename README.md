# Tarun Ghogale Golf Academy

A full-stack golf coaching application for Pune. Visitors browse programs, filter by playing level, read about the coach, and submit lesson enquiries. Submissions receive a reference after the server saves them to SQLite locally or Firestore on Google Cloud. Staff can receive email notifications and review enquiries through a command-line inbox.

See the [project documentation](docs/README.md) for functional and technical specifications, deployment, QA, and the [staff and booking workflow](docs/STAFF-AND-BOOKING.md).

## Run the project from source

Install Node.js 24 or later, open a terminal in this folder, then run:

```sh
npm ci
npm run build
npm start
```

Open **http://localhost:4000**. The first launch creates and seeds `data/academy.sqlite`. Core local browsing and enquiry storage run without an external database service or API key. Cloud integrations require their own configuration.

## Edit the application

```sh
npm ci
npm run dev
```

The development command rebuilds the client and restarts the Node server when source files change. Refresh the browser after an edit. To produce a release build and run the tests:

```sh
npm run build
npm test
```

## Repository layout

| Path | Purpose |
| --- | --- |
| `client/src/` | React components, enquiry form, program filter, gallery and styles |
| `client/public/` | Academy artwork, course imagery and Tarun’s public Instagram thumbnail |
| `server/` | Same-origin HTTP server, request validation, REST API and database connection |
| `database/` | SQLite schema and initial program catalog |
| `scripts/` | Build, development entry point and staff inbox |
| `test/` | API, validation, retry and database persistence checks |
| `dist/` | Generated browser bundle, created by the build and excluded from source control |
| `data/` | Local runtime database, created on startup and excluded from source control |

## Staff inbox

Run these commands in the project directory using the same database path as the server. The list shows the assigned references. Substitute a real reference for REF.

```sh
npm run enquiries
npm run enquiries -- show REF
npm run enquiries -- set REF contacted
npm run enquiries -- set REF closed
```

Only people with access to the server’s files can run the inbox. A receipt records a request for coaching. Staff confirm availability and fees, and follow up using the supplied email.

## Email notifications

Run `npm ci` to install the mail transport. Set these variables in the server environment or in the ignored `.env` file at the project root, then restart the server.

| Setting | Value |
| --- | --- |
| `ENQUIRY_EMAIL_TO` | Academy inbox that receives alerts |
| `SMTP_HOST` | SMTP hostname, such as `smtp.gmail.com` |
| `SMTP_PORT` | Provider port. Defaults to `587` with STARTTLS. Port `465` uses implicit TLS. |
| `SMTP_USER` | Sending account username |
| `SMTP_PASSWORD` | Credential from the sending provider. For Gmail, use an app password if the account supports one. |
| `SMTP_FROM` | Optional sender address authorized by the provider. Defaults to `SMTP_USER`. |

Each alert includes the reference, name, email, phone number, golf experience, lesson focus, program and message in HTML and plain text. Replying to the notification addresses the visitor. Enquiries received after this feature is installed queue in SQLite while SMTP is unconfigured, and failed deliveries retry after five minutes. The original submission remains available in the staff inbox.

## API and persistence

- `GET /api/programs` returns the seeded catalog from SQLite.
- `POST /api/enquiries` accepts `name`, `email`, `phone`, `experience`, an optional `goal`, an optional `programId` and optional `message`. The enquiry form requires a phone number and experience choice. Earlier API clients can omit the phone number and experience. Send JSON and an `Idempotency-Key` header containing a UUID v4. The React client supplies it automatically.
- A first submission returns HTTP 201 and a reference. Replaying the same payload and key returns the existing reference. Reusing a key with different content returns HTTP 409.
- The server validates program IDs against the database and uses parameterized statements. A SQLite transaction applies the schema and seed data on first use. Restarting the server preserves enquiries.
- Locally, `PORT` defaults to 4000, `HOST` to 127.0.0.1, and `ACADEMY_DB` to `data/academy.sqlite` inside the project.

## Google Cloud deployment

The public Cloud Run service stores enquiries in the `golf-academy` Firestore database. A separate, authenticated Cloud Run service sends queued alerts every minute via Cloud Scheduler. On Google Cloud, staff with Firestore access can review submissions in the `academy-enquiries` collection.

Use Cloud Shell or an authenticated Google Cloud CLI with permission to deploy Cloud Run, enable APIs and manage the project's academy service accounts. The project needs active Cloud Billing. Enable Secret Manager and create the `golf-academy-smtp-password` secret with an enabled version containing the sender's Gmail app password.

```sh
bash scripts/deploy-gcp.sh YOUR_PROJECT_ID
```

The deployment defaults to Mumbai (`asia-south1`) and `satwik.kuppili@gmail.com`. Set `ENQUIRY_EMAIL_TO` to change the recipient and `SMTP_USER` to specify a different sending account. Set `ACADEMY_REGION` before the first deployment if you need a different region.

After deployment, open the HTTPS URL printed by the script. Submit a test enquiry and confirm that Firestore records the reference and that the configured inbox receives it. The website container builds from the allowlisted source in `.gcloudignore`. The local SQLite database and `.env` stay on the local machine.

## Content and photography

The dedicated Album section uses downloaded photographs from Tarun’s Instagram. The hero, coach background and program photographs retain the AI-generated academy imagery, alongside the small authentic profile portrait. Original post links and placements are recorded in `docs/PHOTO-SOURCES.md`. The head-coach role describes this academy concept. Oxford Golf Resort is the lesson venue supplied for the project.

[Tarun’s Instagram](https://www.instagram.com/tarun_gone_golfing/) · [Teaching profile](https://in.linkedin.com/in/tarun-ghogale-78874857) · [IPI playing background](https://www.ipi-india.com/pdf/newsletter/IPI-Magazine-August-2021-Golf.pdf) · [IPI coaching clinic](https://www.ipi-india.com/pdf/newsletter/IPI-Magazine-May-2023-Golf.pdf)
