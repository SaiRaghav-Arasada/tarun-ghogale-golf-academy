---
name: webapp-qa
description: Test and diagnose the responsive React web app and its public and staff workflows across desktop, mobile, keyboard and installable web app use. Use after UI or workflow changes and before releases that affect visitors.
---

# Web app QA

Start from the user's requested behavior and the acceptance criteria in `docs/FUNCTIONAL-SPECIFICATION.md`, `docs/OPERATIONS-AND-QA.md`, and `docs/STAFF-AND-BOOKING.md`. Test the changed workflow and its immediate dependencies. Use browser automation suitable for the available environment and inspect screenshots when layout or usability is relevant.

## 1. Create an isolated local preview

Run from the repository root using Node.js 24 or later.

```bash
npm ci
npm run build
npm test
qa_dir=$(mktemp -d)
PORT=4142 ACADEMY_DB="$qa_dir/academy.sqlite" ACADEMY_FIRESTORE_DATABASE='' \
  ACADEMY_SETTINGS_KEY='' ACADEMY_CADDIE_PROJECT='' ENQUIRY_EMAIL_TO='' npm start
```

Use `http://localhost:4142/`. This preview uses a temporary SQLite database and disables live mail, Calendar credentials and Gemini. For tests involving authenticated staff or Caddie responses, use the existing `test/` fixtures, a test-only settings key and simulated mail or model responses. Stop the server after testing. Never direct a test submission at real customer data or trigger actual notifications without explicit authorization.

## 2. Cover the viewport and input modes affected

Use representative profiles such as 1440 × 960 desktop Chromium, 390 × 664 iPhone-profile WebKit and 320 × 660 touch Chromium. Adjust based on the requested device. Use native touchscreen taps on mobile where possible, keyboard navigation on desktop, and a short landscape viewport when working on fixed navigation or dialogs. Browser emulation is evidence of layout behavior in the tested engine. Report physical-device testing only when performed.

Check the following against the current design.

- Main navigation remains visible and usable. On phones the current design uses the left-side navigation and compact Caddie launcher. Verify the content and navigation bounding rectangles do not overlap, links are reachable at short heights, and there is no horizontal page overflow.
- Begin at `/` with the original hero photograph, About Me biography, and booking action. Verify the existing slideshow controls, image crop, loading state and reduced-motion behavior.
- Navigate to `/programs`, `/gallery` and `/contact`, reload each direct route and use browser back and forward. Verify `/about` redirects to `/#coach` and old homepage anchors redirect appropriately.
- Check typography, contrast, touch target size, content wrapping and focus outlines. Inspect the whole viewport and lower-page content, especially the footer and positioning of fixed elements.
- Open booking, lesson detail, photo and Caddie dialogs as relevant. Ensure the close button, Escape where supported, focus return, scrolling, input fields and primary action work without hiding content behind browser chrome or virtual keyboards.

If an automated mobile click reports a hit-testing error, check the element's actual bounding box and use touchscreen interaction to verify the intended behavior. A screenshot alone is insufficient evidence that a control works. Verify a visible outcome after interacting with it.

## 3. Exercise the relevant functional flows

| Flow | Check |
| --- | --- |
| Programs and gallery | Catalog and album loading, filters, published photos, detail viewer and failures with retry behavior. |
| Enquiry | Required fields, invalid input, prefill from program or Caddie, edit before sending, receipt and retry without duplicate records. Use fictitious contact data locally. |
| Calendar | Available times in India-local dates, a booked-only response, time taken before submission and disconnected Calendar fallback. Use an isolated fixture for reservations and invitations. |
| Staff | Sign-in, permitted and forbidden role actions, failed load and retry, protected routes, session invalidation and redacted configuration. Follow the role matrix in the staff specification. |
| Caddie | Natural-language short replies, multiple contact values across turns, localized text, scroll behavior, review inside the chat, busy/failure state and fallback to form. Use the [agent skill](../adk-agent-development/SKILL.md) for detailed checks. |
| Installable app | Load the manifest and app icons, verify worker activation, simulate offline homepage navigation, check the reconnect screen and restore network access. Staff, API, and OAuth requests must remain network-only. |

For API or state changes, prefer the existing Node test suite and fixtures for validation and race conditions. The browser check verifies the user-visible journey on top of those tests.

## 4. Document and verify the release

Capture representative screenshots using fictional information and report the device profile, test URL, browser engine and observable results. Verify interrupted input and focus where relevant. If a layout change has a regression, fix and repeat the affected checks.

For a live release, run read-only HTTP and browser checks against the staged URL, then repeat on the public HTTPS URL after promotion according to the [Cloud Run deployment skill](../gcp-cloud-run-deploy/SKILL.md). Use production data only through normal public read paths. Record measured checks and any unavailable physical-device, live model or integration verification separately in `docs/CHANGELOG.md` and the final report.
