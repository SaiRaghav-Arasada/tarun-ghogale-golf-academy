# Technical specification

Photo metadata supports focusX and focusY as a pair of integer percentages from 0 to 100. Missing or null pairs use existing layout defaults. The gallery grid and homepage apply CSS object-position. The enlarged view uses contain. Staff upload previews use temporary blob URLs.

Authenticated staff GET /api/staff/slots?from=YYYY-MM-DD&through=YYYY-MM-DD returns stored slots and googleCalendar status. Connected responses include availability from the visitor schedule or availabilityError if the lookup fails. Generated times are read-only.

## Architecture

The browser loads the public site or the staff dashboard as a React application and calls a same-origin Node.js HTTP server. The public service serves the built files and exposes the program and enquiry endpoints. Local development uses SQLite. The production website uses Firestore and a separate Cloud Run service for email delivery.

```mermaid
flowchart LR
    Browser --> Web["Public Node.js website"]
    Web -->|OAuth, free-busy, events| Google["Google Calendar API"]
    Web --> Static["React bundles and public assets"]
    Web -->|Local| SQLite["SQLite and local email queue"]
    SQLite --> LocalMailer["Local SMTP worker"]
    Web -->|Cloud Run| Firestore["Firestore academy-enquiries"]
    Scheduler["Cloud Scheduler"] -->|OIDC POST /deliver| Worker["Private Cloud Run email service"]
    Worker --> Firestore
    Worker --> Secret["Secret Manager"]
    Worker --> SMTP["SMTP provider"]
    LocalMailer --> SMTP
```

## Source map

| Path | Responsibility |
| --- | --- |
| `client/index.html` and `shared/public-pages.js` | Public HTML template, route definitions and page metadata |
| `client/src/main.jsx` | Page selection, program loading, redirects for old homepage anchors and shared dialogs |
| `client/src/Layout.jsx` | Responsive primary navigation, hero slideshow, biography, contact section, and footer |
| `client/src/Programs.jsx` | Program filtering, cards, and detail dialog |
| `client/src/Practice.jsx` and `putting.js` | Lesson finder, putting controls, hole definitions, and putt calculation |
| `client/src/Enquiry.jsx` | Contact form, questionnaire, field-level errors, retry key, and confirmation |
| `client/src/Experience.jsx` and `database/album.json` | Coaching steps, album controls, image captions, and original post references. `client/src/main.jsx` shares the public album response with the hero slideshow in `client/src/Layout.jsx`. |
| `client/src/{styles,dialog,practice}.css` | Typography, responsive layout, dialogs, cursor, and creative interactions |
| `client/public/` | Local fonts, images, and brand assets |
| `server/start.mjs` | Runtime settings, local or cloud persistence, HTTP lifecycle |
| `client/src/api.js` and `calendar-ui.js` | Browser requests, JSON errors and India-local booking dates |
| `client/staff.html`, `client/src/staff-main.jsx`, `Staff.jsx`, and `staff.css` | Staff entry point, sign-in and dashboard |
| `shared/enquiry.js` | Golf experience and goal values shared by the browser, Caddie and enquiry API |
| `server/staff.mjs`, `staff-auth.mjs`, and `records.mjs` | Staff and booking routes, access control, encryption, and SQLite/Firestore record adapters |
| `server/http.mjs` and `responses.mjs` | HTTP routing, request-body cap, security headers and shared API responses |
| `server/static.mjs` | Public file allowlist, streamed responses, video byte ranges and browser cache policy |
| `server/catalog.mjs` | Program catalog loading and saved overrides |
| `client/public/privacy.html` | Public privacy policy covering enquiries, bookings, and Google Calendar data use. Served at `/privacy` without JavaScript. |
| `client/src/InstallApp.jsx`, `client/public/manifest.webmanifest`, and `client/public/app-icon-*.png` | Footer install guidance and native install prompt when supported. The manifest launches the homepage in standalone mode and supplies the app name, colours and icons. |
| `client/src/Caddie.jsx`, `server/caddie.mjs`, and `server/caddie-agent.mjs` | `POST /api/caddie` accepts `text` (up to 500 characters), allowlisted `question` and enum `preferences`, a BCP 47 `language` tag and `knownContact` field names with `X-Academy-Client: web`. Google Cloud Gemini interprets the current message through ADK’s `update_enquiry` tool. The response may contain preference updates, grounded contact values, a coaching note, beginner advice, a localized reply and a review label. The browser retains the draft until submission through the enquiry form. The Caddie API has no calendar or enquiry writes. The browser sends optional boolean `goalAsked` and `browsing` flags to preserve context and uses `interest` for an invitation to prepare an enquiry. The optional per-turn `intent` accepts `fees`, `availability`, `options`, `browse`, `review` or `join`. The English response and the suggested review program share the lesson selection logic in `client/src/caddie-flow.js`. Translated responses use the model’s localized reply. |
| `client/public/service-worker.js` and `client/public/offline.html` | The public homepage registers the worker. It handles same-origin homepage navigations with a network-first request and caches only the public offline screen. API, staff, OAuth and asset requests bypass the worker. |
| `ACADEMY_GOOGLE_VERIFICATION_FILE` | Optional runtime setting for the exact Google Search Console challenge filename. The server serves only the configured, validated path without exposing any other files. |
| `server/api.mjs` | Request validation, normalization, idempotent creation, and local repository adapter |
| `server/database.mjs` | SQLite connection, catalog seed, and migrations |
| `server/firestore.mjs` | Cloud repository adapter and email delivery leases |
| `server/enquiry-email.mjs` | SMTP transport, HTML and plain text template, and local worker |
| `server/cloud-email.mjs` | Private service that processes the cloud queue |
| `database/` | Program catalog, SQLite schema, and email queue schema |
| `scripts/` | Build, development launcher, local inbox, and deployment entry point |
| `test/` | Request validation, persistence, migrations, local worker, and email formatting coverage |

Node.js 24 runs the application. esbuild generates separate `dist/app.js` and `dist/app.css` files for the public site and `dist/staff.js` and `dist/staff.css` for the staff dashboard. Each build recreates `dist` and copies the public assets with their names intact. The multi-stage Dockerfile installs the locked dependencies, builds the browser bundle, prunes development packages, and runs the app as the `node` user. Dependencies and version pins are in [package.json](../package.json).

## Public HTTP contract

### Static requests

`GET /` and `GET /index.html` return the page. The build generates a distinct HTML document for each public page. The public routes are `/`, `/programs`, `/gallery` and `/contact`. The former `/about` route redirects to `/#coach`, preserving query parameters. The staff dashboard is served at `/admin`. The server also allows the public and staff bundles, the two named SVGs, lower-case JPG/WebP asset names, WOFF2 fonts, and the named `/assets/first-tee.mp4` video. Files are streamed. The video route supports single byte range requests. HTML, JavaScript, CSS and the manifest require cache revalidation. `HEAD` returns the same static metadata with no body. Unlisted paths return 404. Static URLs have a content security policy scoped to the site's own resources, including the cursor. The policy disallows embedding the site in another page.

### Program catalog

`GET /api/programs` returns `{ "programs": [...] }`. Program items include the stable ID, name, badge, supported levels, format, icon, description, introduction, topics, and photo alt text. SQLite seeds the catalog when creating a database. The Firestore deployment reads program data from the bundled JSON file. Supported program IDs are `foundations`, `private`, and `group`.

### Submit an enquiry

`POST /api/enquiries` requires JSON and a version 4 UUID in the `Idempotency-Key` header. The maximum request body is 16,384 bytes.

```json
{
  "name": "Example Golfer",
  "email": "golfer@example.com",
  "phone": "+1 (202) 555-0146",
  "experience": "beginner",
  "goal": "short-game",
  "programId": "private",
  "message": "I usually play on Saturdays."
}
```

| Input | Validation or normalization |
| --- | --- |
| `name` | Required non-empty string after trimming, up to 80 characters |
| `email` | Required email-shaped string, trimmed and lowercased, up to 254 characters |
| `phone` | Required by the website. Older API callers may omit it. When supplied, accepts up to 32 input characters, strips spaces, dots, brackets and hyphens, and stores 7–15 digits with an optional leading plus. |
| `experience` | Required by the website. Older API callers may omit it. Accepted codes are `new`, `beginner`, and `improver`. |
| `goal` | Optional. Accepted codes are `start`, `swing`, `short-game`, `course`, and `consistency`. Empty and null values represent no selection. |
| `programId` | Optional. A supplied ID must exist in the program catalog. |
| `message` | Optional string, trimmed and capped at 700 characters. |

| HTTP status | Response or meaning |
| --- | --- |
| 201 | New enquiry saved. Returns `{ "reference": "TG-…" }`. |
| 200 | Replay of the same normalized fields under the same request key. Returns the original reference. |
| 400 | Invalid JSON or invalid request key. |
| 404 | Unknown API route. |
| 405 | Unsupported method. |
| 409 | Existing request key with different normalized fields. |
| 413 | Request body exceeds the size limit. |
| 415 | Unsupported content type. |
| 422 | Invalid fields or unknown program. Some errors include a `field` key for focus and display. |
| 500 | Server or persistence failure. |

API responses use `Cache-Control: no-store`. The public endpoint does not list enquiry records. References are generated from eight random bytes as a `TG-` prefix plus 16 uppercase hexadecimal characters.

## Database model

### Local SQLite

Default database is `data/academy.sqlite`. The application enables a five-second busy timeout, foreign keys, and WAL journaling. Startup runs migrations in an immediate transaction and rolls back if a migration fails.

| Table | Key and purpose |
| --- | --- |
| `programs` | Text `id`, unique display position, name, and JSON detail |
| `enquiries` | Reference primary key and unique request key, contact details, optional program relationship, experience, goal, message, status, and created time |
| `enquiry_email` | Enquiry reference as primary key and foreign key, next attempt time, and delivered timestamp |

Version 1 introduced the catalog and enquiries. Version 2 added the email queue, partial index, and trigger. Version 3 added the nullable phone field. Version 4 added nullable experience and goal. Version 5 adds a private staff note and the `academy_records` table. Version 6 adds nullable discussion start, end and booking reference fields. Each older database upgrades in place. The trigger enqueues new enquiries as part of insertion. Existing rows can keep null questionnaire and discussion fields and can be replayed with their original payload.

Local statuses are `new`, `contacted`, and `closed`. The production data adapter currently manages enquiry persistence and email state independently of these CLI statuses.

### Cloud Firestore

The `golf-academy` database contains an `academy-enquiries` collection. The document ID is the request key. Documents contain the reference, normalized fields, `created_at` in UTC, and internal delivery fields. A Firestore transaction checks the document and creates it once. There is no separate document for the email queue. A recorded `retry_after` makes the document due for processing. Successful delivery stores `sent_at` and removes `retry_after`.

## Email delivery

The website returns a receipt after saving the enquiry. A worker obtains a five-minute retry lease before sending. On success it records delivery. On failure the lease allows a retry after five minutes. SMTP acceptance and the database update are separate operations. If delivery succeeds but the result cannot be saved, a later retry can resend the notice. The Message-ID remains stable for the enquiry reference.

The local worker polls SQLite. The cloud worker handles `POST /deliver` and processes up to 12 due documents each invocation. Scheduler uses an OIDC token and a service identity authorized to invoke the worker. The public website identity does not need the SMTP secret.

The template formats timestamps in India Standard Time, escapes externally supplied values before rendering HTML, preserves message line breaks, and sends a matching plain text part. The sender account supplies the From address and the golfer supplies Reply-To. [Email source](../server/enquiry-email.mjs)

## Deployment and security boundaries

- The public website and mail worker run from the same built image, with different runtime commands and service accounts.
- Cloud roles scope the website and worker to the academy database. The mail service account can access the SMTP secret.
- The Docker and source upload allowlists keep local data, environment files, and documentation outside the release image.
- Firestore stores contact information. Public routes project only public booking and photo fields. Staff routes require a valid session and authorize account-management actions on the server. [Staff and booking specification](STAFF-AND-BOOKING.md)

## Calendar and staff API

Staff mutations use `POST` with `Content-Type: application/json` and `X-Academy-Client: web`. Protected routes verify the session cookie and the current account role. The server does not accept cross-origin requests through CORS. The maximum JSON body is 16 KiB, except photo upload which permits up to 820,000 bytes for base64 and metadata.

| Route under `/api` | Method and access | Purpose |
| --- | --- | --- |
| `slots` | GET, public | List available 30-minute future times, using Google free/busy when connected, within an optional `from` and `through` range |
| `bookings` | POST, public | Reserve a generated Google slot with date, ID, UUID request ID, and customer name/email/phone; Google invitation is sent |
| `album` and `photos/{id}` | GET, public | Read published album metadata and uploaded JPEGs |
| `staff/apply` and `staff/verify` | POST, public onboarding | Request a mailbox code, verify it and set the account password |
| `staff/sign-in` | POST, public | Create a staff session after password verification |
| `staff/session` and `staff/sign-out` | GET and POST, staff | Read current identity or terminate the session |
| `staff/slots` | GET and POST, Power Admin or owner | List by date range, publish, block, cancel, reopen and complete slots |
| `staff/google-calendar` | GET and POST, Power Admin or owner | Read redacted status, stage or discard encrypted credentials, or save working days |
| `staff/google-calendar/connect` | POST, Power Admin or owner | Start OAuth for the current or staged client. An active connection requires `confirmed: true`. |
| `staff/google-calendar/disconnect` | POST, Power Admin or owner | With `confirmed: true`, retire the active connection and keep its encrypted authorization for existing appointments |
| `oauth/google/calendar/callback` | GET, Google OAuth callback | Validate state cookie, exchange authorization code, verify identity/scopes, encrypt tokens |
| `staff/calendar-config` | POST, Power Admin or owner | Legacy embedded schedule configuration; not used for enquiry booking |
| `staff/enquiries` | GET and POST, staff | Read 50 at a time using an optional cursor, and update status and private notes. Booking fields are reserved for Power Admins and the owner. |
| `staff/photos` | GET and POST, staff | List album metadata, upload a JPEG, or edit album metadata |
| `staff/photos/{id}` | GET, staff | Preview an uploaded JPEG regardless of visibility. Requires a current session. Returns private, non-cacheable bytes, 401 for guests and 404 for missing uploads. |
| `staff/programs` | POST, staff | Save overrides for an existing program |
| `staff/mail` | GET and POST, Power Admin or owner | Read redacted email configuration or save recipients and encrypted SMTP settings |
| `staff/accounts` | GET and POST, Power Admin or owner with role restrictions | Review applications, approve and decline, manage roles, suspend, restore and start resets |

### Durable staff data

SQLite stores staff records in `academy_records`, keyed by record kind and ID. Firestore uses an `academy-` prefix for the equivalent collections. Legacy manual booking slots are kept in one record per local date so overlap checks and reservations serialize on that date. The staff collection stores verification and approval state, password hash and salt, role flags, last decision metadata, login throttle and queue timestamps. The sessions collection stores hashes of session tokens, account version and expiry. Settings records hold the encrypted SMTP password, mail recipients, and public Google appointment embed URL. Album metadata and JPEG payloads are stored separately, with original entries supplied by the bundled album JSON. Program overrides preserve the public catalog IDs used by existing enquiries.

Bundled album entries use IDs of the form `original-<zero-based index>`. Append entries to preserve existing staff edits. Bundled entries can set default `order` and `hidden` values. Staff overrides take precedence. Photos without a known date or original social post omit those optional fields.

A process-level 256-bit secret protects enrollment and reset codes, mail settings and Google OAuth credentials/tokens using AES-GCM with a random nonce and different authenticated contexts. The deployed public site and mail worker both need this key. The original SMTP password still belongs to the mail worker alone. Preserve the settings key across deployments, since replacing it without migrating the data renders stored settings unreadable.

Google Calendar requests use `calendar.events.freebusy` to check the primary calendar and `calendar.events.owned` to create and cancel academy discussion events. The app requests OpenID identity scopes to show the connected account. It does not list or read event resources. Availability is cached for 20 seconds per requested date range; local reservations are transactionally checked against busy intervals. Booked events are private and include only the guest details needed to create the invitation. OAuth client credentials come from `ACADEMY_GOOGLE_CLIENT_ID` and `ACADEMY_GOOGLE_CLIENT_SECRET` server configuration, with an encrypted dashboard configuration taking precedence after successful consent for a staged client. OAuth authorization prompts Google to show an account chooser and consent. The public callback origin comes from `ACADEMY_PUBLIC_ORIGIN` when configured, or the Cloud Run forwarded host (only `.run.app` hosts are accepted) in production; local development uses its request host.

The public Cloud Run alias in ACADEMY_PUBLIC_ALIAS serves the same site and APIs. A request for /admin on that host redirects to ACADEMY_PUBLIC_ORIGIN so staff cookies and the registered OAuth callback use the same origin.

OAuth state is bound to the initiating staff session and settings revision. The callback rechecks privileges and rejects an obsolete handover. Each new Google booking stores its connection ID. The settings record keeps retired authorizations for earlier events, the latest dashboard notice, and a retry queue for emails to other Power Admins and the owner. Old bookings without a connection ID use the legacy calendar authorization.
