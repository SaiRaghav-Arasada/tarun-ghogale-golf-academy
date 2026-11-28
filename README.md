# Tarun Ghogale Golf Academy

A full-stack golf coaching application for Pune. Visitors browse programs, filter by playing level, read about the coach, and submit lesson enquiries. Submissions receive a reference only after the server writes them to SQLite. Staff review enquiries through a local command-line inbox.

## Run the downloaded project

Install Node.js 24 or later, open a terminal in this folder, then run:

```sh
npm start
```

Open **http://localhost:4000**. The archive includes the compiled React client. Starting this copy needs no package installation, network access, database service, or API key. The first launch creates and seeds `data/academy.sqlite`.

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
| `dist/` | Ready-to-run browser bundle included in the ZIP |
| `data/` | Local runtime database, created on startup and excluded from source control |

## Staff inbox

Run these commands in the project directory using the same database path as the server. The list shows the assigned references. Substitute a real reference for REF.

```sh
npm run enquiries
npm run enquiries -- show REF
npm run enquiries -- set REF contacted
npm run enquiries -- set REF closed
```

Only people with access to the server’s files can run the inbox. The public API does not expose submitted names, emails or messages. A receipt records a request for coaching. Staff still confirm availability and fees, and follow up using the supplied email. Automatic emails and calendar reservations are outside this version.

## API and persistence

- `GET /api/programs` returns the seeded catalog from SQLite.
- `POST /api/enquiries` accepts `name`, `email`, an optional `programId` and optional `message`. Send JSON and an `Idempotency-Key` header containing a UUID v4. The React client supplies it automatically.
- A first submission returns HTTP 201 and a reference. Replaying the same payload and key returns the existing reference. Reusing a key with different content returns HTTP 409.
- The server validates program IDs against the database and uses parameterized statements. A SQLite transaction applies the schema and seed data on first use. Restarting the server preserves enquiries.
- `PORT` defaults to 4000, `HOST` to 127.0.0.1, and `ACADEMY_DB` to `data/academy.sqlite` inside the project. For deployment, use persistent storage for the database and a TLS reverse proxy. This package is configured for local use.

## Content and photography

The small coach portrait comes from Tarun’s public Instagram profile. The landscape and program photographs are illustrations generated for the academy design. The head-coach role describes this academy concept. Oxford Golf Resort is the lesson venue supplied for the project.

[Tarun’s Instagram](https://www.instagram.com/tarun_gone_golfing/) · [Teaching profile](https://in.linkedin.com/in/tarun-ghogale-78874857) · [IPI playing background](https://www.ipi-india.com/pdf/newsletter/IPI-Magazine-August-2021-Golf.pdf) · [IPI coaching clinic](https://www.ipi-india.com/pdf/newsletter/IPI-Magazine-May-2023-Golf.pdf)
