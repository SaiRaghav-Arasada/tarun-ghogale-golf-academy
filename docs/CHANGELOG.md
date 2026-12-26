# Change log

## Admin release verification

Cloud Run routed 100% to website revision `golf-academy-00061-cew` and worker revision `golf-academy-email-00014-bay`. Staged and production routes, bundle comparisons, protected endpoints and media range checks passed. Chromium at 1440 px and WebKit at 320 and 390 px checked the sign-in screen, home, gallery and enlarged viewer. Signed-in writes and simulated calendar tests were local only. The staged worker denied anonymous access.


Staff can select a focus point on upload and edit, preview three crops and publish the chosen framing. The gallery viewer keeps the full image.

Show slots now displays Google availability separately from saved records and reports free/busy failures. Local build and 25 tests passed. Chromium at 1440 px and WebKit at 390 and 320 px switched between a saved slot and an empty day, returned to the original date and displayed a simulated Google opening. Live calendar verification remains pending.

## Admin portal fixes · local verification

- Added hidden photo previews, visibility filters and complete upload listing across storage pages. The homepage now respects the clinic photo’s publication status. Program responses exclude staff edit metadata.
- Preserved older enquiry pages after saves, added pagination retry, corrected the calendar range after publication, made duration optional and cleared sender fields after saving. Improved expired-session handling, account labels and phone tabs.
- Local build and 24 automated tests passed. Local Chromium at 1440 px and WebKit at 390 and 320 px covered all six panels with isolated records, including a second-page enquiry, slot blocking and reopening, program edits, recipient changes and hidden upload publication. Production verification is pending.

## Current workspace release

- Updated the Caddie prompt and English dialogue to suggest a lesson based on coaching needs, handle questions about fees and availability, respect browsing, ask only for missing contact details and allow earlier editable review. Submission still requires the visitor to send the form.
- Local build and 21 tests passed. Simulated model replies on mobile WebKit and desktop Chromium verified the coaching goal, missing-contact follow-up, draft prefill and review without sending. Staging used live Gemini for English, Hindi and Marathi, including a fee question and a synthetic private coaching enquiry.
- Cloud Run revision `golf-academy-00058-hov` received 100% of website traffic. Production checks verified routes, staff protection, video byte ranges, matching bundles, navigation and dialogs across four browser profiles. A live English chat populated the editable form without submitting it. See the [UX review](UX-REVIEW.md) for the separate layout findings and device limitations.

- Replaced the fixed phone column with a collapsible left Menu and restored full-width content. The Caddie footer now shows only the Privacy link. The privacy page retains processing and age details.
- Local build and all 15 tests passed. Touch checks covered 390 px WebKit, 320 px Chromium and short landscape Chromium. Desktop Chromium at 1440 px verified horizontal navigation. All four profiles checked booking and Caddie access.
- Cloud Run revision `golf-academy-00055-yog` serves 100% of traffic. Staged and live checks passed on all four profiles for menu interactions, booking, the Privacy-only chat footer and page navigation. Routes, staff access protection, video ranges and bundles passed. Phone checks used emulation.

- Added reusable production-readiness, web app QA and ADK agent development skills. The skills describe code review, regression checks, and natural-language enquiry testing with fictional data. This documentation release does not change the application or production deployment.

- Documented the Cloud Run deployment procedure in a reusable repository skill with generic project and account placeholders. No production configuration or rollout was changed by this documentation update.

- Moved the persistent phone navigation and its Caddie launcher to the left side.
- The local build and all 15 tests passed. The latest local check verified the left menu and Caddie on 390 px WebKit and 320 px Chromium across all four public pages, plus desktop navigation at 1440 px and booking dialog access.
- Website revision `golf-academy-00053-tur` serves 100% of traffic. Staging and public HTTPS checks verified the left menu and Caddie on all four public pages at 390 px in WebKit and 320 px in Chromium, horizontal navigation at 1440 px, and booking dialog access. Both environments matched the four built bundles and passed route, staff access and video range checks. Phone tests used emulation.

- Improved phone layouts with a slimmer right-side navigation, icon labels, a more prominent first photo, full-width booking action, and single-column gallery.
- The local build and all 15 tests passed. Browser checks passed in desktop Chromium, iPhone-profile WebKit and a 320 px phone viewport. Local iPhone-profile checks also verified the Caddie dialogue and gallery photo viewer.
- Website revision `golf-academy-00051-nav` serves 100% of production traffic. Staged and live browser checks passed in all three viewport profiles. The public pages, About redirect and bundles matched the release build.

- Removed the Why Play Golf section and its putting research panel from Programs.
- All 15 tests passed. Website revision `golf-academy-00049-lur` serves 100% of production traffic. Live desktop and phone browser checks verified that the section is absent and the remaining Programs content is reachable.

- Restored the About Me biography to the homepage. Replaced the mobile menu with a persistent vertical navigation column on the right, reserving space for the Caddie launcher. The former About URL redirects to the biography.
- All 15 tests passed. Desktop Chromium, iPhone-profile WebKit and a 320 px phone viewport verified the visible navigation, homepage biography, booking dialog and separate remaining pages.
- Website revision `golf-academy-00047-son` serves 100% of production traffic. Live browser checks passed in all three viewport profiles, and the public documents and bundles matched the release build. The former About URL returned the expected redirect.

- Replaced the long homepage with separate About Us, Programs, Gallery and Contact Us pages. Kept booking in the header on every page. Old homepage section links open their corresponding pages.
- All 15 tests passed. Desktop Chromium and iPhone-profile WebKit verified separate pages, reloads, booking dialog access and old-link redirects locally and in staging.
- Website revision `golf-academy-00045-zem` serves 100% of production traffic. Live checks matched the five public HTML documents and bundles to the build and verified desktop and mobile navigation, booking dialog access and staff page routing.

- Simplified the homepage introduction to one booking action and removed the full-screen video intro. Added the five requested links across the desktop header and in the right-aligned mobile menu.
- All 15 tests passed. Browser checks covered a 1440 px desktop, an iPhone profile and a 320 px phone layout, including the section links, enquiry dialog and focus return.

- Separated the public and staff builds, organized shared enquiry validation and catalog reads, and removed unused photos and styles. Static files stream from disk, with revalidation for HTML and bundles. Updated ADK and esbuild and patched transitive dependencies in the lockfile.
- A clean install and build passed all 15 tests. npm reported zero known vulnerabilities. Desktop Chromium and iPhone-profile WebKit verified the public and staff pages and completed a local enquiry with a model fixture and isolated data.
- Website revision `golf-academy-00043-xub` and worker revision `golf-academy-email-00012-r57` serve 100% of traffic. Live checks matched the public and staff bundles to the build and verified the program and photo APIs, availability, video ranges, protected staff routes and Gemini. The private worker returned 403 to an unauthenticated request and 204 on its scheduled delivery endpoint. Production smoke checks created no test enquiries or email.

- Expanded the Caddie dialogue and moved the review action into the transcript. The Caddie replies in the visitor’s language when supported by Gemini, remembers the language through contact-only replies and recognizes common localized phone digits. Shortened the chat privacy notice and linked to the details.
- The local build and all 15 tests passed. Desktop Chromium and iPhone-profile WebKit checked the larger dialogue, in-chat review action, privacy link and English submission using an isolated test database. Model fixtures also verified Hindi contact turns and Arabic right-to-left layout.
- Website revision `golf-academy-00041-hal` serves 100% of production traffic. The live English review and Arabic contact extraction passed with fictitious details and no enquiry submission. Staged Gemini returned Hindi and Marathi replies. Some staged responses required follow-up for details already given, including golf experience and an email address.

- Simplified the Caddie to a single conversation. Google Cloud Gemini interprets coaching requests and contact details typed together or across turns. The visitor reviews the prefilled form and explicitly sends the enquiry. Removed discussion scheduling from the Caddie and its review.
- The local build and all 15 tests passed. Desktop Chromium and iPhone-profile WebKit exercised the ADK flow with a model fixture, verified combined and multi-message contact intake, and submitted only after review to an isolated test database.
- Website revision `golf-academy-00038-mar` serves 100% of production traffic. A live browser check used Gemini with fictitious details and verified the prefilled review without making any enquiry, booking or calendar request. Also verified on staging that “Own” maps to a solo lesson.

- Reworked the Caddie as a chat with one question at a time, quick replies, a persistent message box and a recommendation inline. Visitors can correct preferences before reviewing the enquiry.
- Added an ADK agent that interprets typed requests with Gemini and reads the discussion calendar. Visitors can pick a displayed slot by message or button, add contact details in dedicated fields, and open the existing booking review by saying “proceed.”
- Local build and all 15 automated tests passed. Desktop Chromium and iPhone-profile WebKit verified the chat with a mocked Gemini response through the ADK runner, including choosing a slot, keeping contact fields out of model requests, and reviewing the booking before any write.
- Website revision `golf-academy-00033-wek` serves 100% of traffic. Live Gemini and calendar checks passed on desktop Chromium and iPhone-profile WebKit. One desktop availability request did not return times on the first run, and the desktop rerun passed. The checks stopped at booking review and created no enquiries or appointments.
- Kept the Caddie’s message-processing notice and linked the privacy policy to Google Cloud’s training restriction.

- Added the Caddie, a golf-themed lesson assistant that prepares an editable enquiry draft. It provides a guided fallback and supports optional Gemini text interpretation with a shared usage limit.
- The local build and all 15 automated tests passed. Desktop Chromium and iPhone-profile WebKit checked guided choices, free text, contact detail validation, editable form prefill and focus restoration.
- Website revision `golf-academy-00031-2qp` serves 100% of traffic. The academy runtime uses the `academyCaddiePredict` role for model inference. Live browser checks passed, and Gemini 3.1 Flash-Lite returned the expected preferences for a synthetic enquiry. The checks created no enquiries or bookings.

- Made the public site installable as the Tarun Golf web app. Added footer install guidance and an offline reconnect screen for homepage launches.
- The local build and all 14 automated tests passed. Chromium reported no installability errors and passed offline recovery. Desktop Chromium and iPhone-profile WebKit checked the install guide, manifest, icons, worker and online booking and staff endpoints.
- Website revision `golf-academy-00030-4ct` serves 100% of traffic. Live browser checks verified the install assets, staff sign-in route and booking availability endpoint. Chromium reported no installability errors and recovered from a simulated offline launch. Physical-device installation was not tested.

- Restored the fairway swing photo as the first homepage slideshow image, followed by the group clinic and driving range.
- The local build, all 14 automated tests, and desktop and mobile slideshow checks passed.
- Website revision `golf-academy-00029-dz9` serves 100% of traffic. Desktop Chromium and iPhone-profile WebKit confirmed the fairway photo opens the live slideshow and all 12 slides still cycle.

- Added automatic rotation with pause and manual navigation to the homepage slideshow. It includes the featured shots and public album. Updated the album’s Instagram link and added Tarun’s LinkedIn profile to About me.
- The local build and all 14 automated tests passed. Desktop Chromium and iPhone-profile WebKit verified autoplay, pause, reduced motion, wraparound across all 12 slides, and both social link destinations in the page markup.
- Website revision `golf-academy-00028-j6k` serves 100% of traffic. The public site passed the slideshow and social link checks in desktop Chromium and iPhone-profile WebKit. Chromium also confirmed that rotation pauses offscreen, in a site dialog, and on keyboard focus, and that the opening video and fallback still dismiss.

- Added 11 academy-supplied photos across the homepage carousel, coaching cards, coach profile, and album. The album leads with six new photos and hides four older photos by default. Staff can edit and restore bundled photos.
- The local build and all 14 automated tests passed. Desktop Chromium and iPhone-profile WebKit loaded the carousel, program photos, and coach photo and passed album filter and viewer checks.
- Website revision `golf-academy-00027-4h4` serves 100% of traffic. The public site served all 11 new photos and listed the six new album entries first. The live carousel, program details, and album viewer passed desktop Chromium and iPhone-profile WebKit checks.

- Attached the no-registration-fee Cloud Run address [tarun-golf.cloud.run](https://tarun-golf.cloud.run/) to the public website. The original address remains available. The new address sends staff sign-in to the registered OAuth origin.
- Website revision golf-academy-00026-bm2 serves 100% of traffic. Cloud Run confirmed the mapping was ready. Live checks passed for both homepages and the program, calendar and privacy pages. The public alias redirected staff sign-in correctly, staff session requests required authentication and the calendar returned available slots.

- Added a lesson scorecard to the finder and golf-themed confirmation graphics. The ball rolls into the cup for confirmed discussions, with a static graphic for reduced motion.
- The local build completed. Website revision `golf-academy-00025-lq7` serves 100% of traffic. Live JavaScript and CSS matched the build.

- Improved focus and form border contrast, phone touch targets, menu scrolling, and time labels. Returning from a discussion opened in the mobile menu restores focus to its trigger.
- Loaded discussion times on demand and cleared stale selections after conflicts. Validated phone numbers before placing a booking and added retry and booked-only states.
- Added staff panel retry and stale-response handling, matched the initial Calendar filter to the visible dates, and added confirmation before cancelling a booked discussion. Updated the privacy policy to reflect Power Admin access and retained authorization for existing appointments.
- Local verification passed all 14 automated tests and the build. Chromium and WebKit phone profiles covered the intro, navigation, program filters and details, finder, gallery, enquiries, booking recovery, and staff access. A local booking matched the staff record. Regular Admin edits and a hidden photo upload used a separate temporary database.
- The homepage was checked at 12 widths from 320 to 1440 pixels. Axe reported no violations in the six audited views. In the phone profiles Chromium played the MP4 and WebKit used the animated fallback. Both dismissed it and bypassed the intro when reduced motion was enabled.
- Website revision `golf-academy-00024-6lm` serves 100% of traffic. The live homepage, privacy and staff pages loaded. The program catalog, album, connected calendar and video range endpoint responded. Staff routes rejected unauthenticated requests, the mail worker remained private, and the scheduler was enabled. Physical phone playback and live message or invitation delivery were not exercised.

- Trimmed a watermark-free tee shot to 1.77 seconds, with impact in the first second. Capped the intro at 2.9 seconds including loading.
- The local build completed. Website revision `golf-academy-00023-x25` serves 100% of traffic, and the live intro assets matched the build.

- Made the opening shot run on each homepage load, removed the hero play button, and added an animated image fallback for blocked or slow autoplay. Replaced the clip with a shot visibly leaving the grass and slowed the moment of impact.
- The local build completed. Website revision `golf-academy-00022-75j` serves 100% of traffic. The live intro assets matched the build and MP4 range access returned 206. Physical phone playback was not checked.

- Replaced the wide opening clip with a 1080p close-up of the club striking the ball. Added a manual play button for devices that block autoplay and adjusted the portrait crop for phones.
- The local build completed. Website revision `golf-academy-00021-mn4` serves 100% of traffic. An HTTP check with an iPhone user agent returned 200 for the homepage and 206 for a video byte range. Live bundles and video matched the local build. Physical phone playback was not checked.

- Added a short, muted tee shot with a cinematic reveal on the first homepage visit in a tab. The sequence has a skip control and respects reduced-motion preferences.
- The local build completed. Website revision `golf-academy-00020-66h` serves 100% of traffic. Live bundles and the video matched the build, and the video route returned HTTP 206 for a byte range.

- Removed the enquiry button from Tarun’s profile section to reduce repeated calls to action.
- The local build completed. Website revision `golf-academy-00019-fpt` serves 100% of traffic, and live JavaScript matched the local build.

- Added a three-step putting routine, a study citation, and a link to the putting challenge in Why Golf. The research copy limits the result to golf putting.
- The local build completed. Website revision `golf-academy-00018-dl6` serves 100% of traffic. Live JavaScript and CSS matched the local build.

- Reduced Instrument Serif heading sizes and spacing across the site, including the hero, coach name, and brand wordmark.
- Framed the coach portrait around Tarun’s face and upper body to exclude the football.
- The production build completed locally. Website revision `golf-academy-00017-bxl` serves 100% of traffic. Live JavaScript, CSS and the portrait asset matched the local build.

- Restricted regular Admins to Enquiries, Photos and Programs. Calendar, booking data, Google app settings, email settings and staff management require Power Admin or owner access.
- Staged Google app replacements until successful consent. Kept enquiries, slots, invitations and the original calendar for existing bookings. Calendar changes queue an email for other Power Admins and the owner and appear in the dashboard.
- Local QA passed all 13 tests and the production build. The tests checked restricted staff routes, preservation of bookings across a handover, cancellation on the original calendar, and notice queue delivery to a mock sender.
- Website revision `golf-academy-00015-2cz` and email worker revision `golf-academy-email-00011-bsp` each serve 100% of traffic. Live checks confirmed the current Google Calendar still supplies slots, staff routes require authentication, and the email worker remains private. A live calendar handover and mailbox delivery were not exercised.

- Changed the admin Calendar panel to a single Connect/Change Google Calendar button. OAuth prompts the admin to choose a Google account, and OAuth client credentials are read from server configuration rather than the product UI.
- Deployed website revision `golf-academy-00013-wk8` to `asia-south1` with 100% traffic. Live checks returned 200 for `/admin` and `/api/slots`; the public response confirms Google Calendar is not connected because production OAuth credentials are not configured.
- Google branding is verified. OAuth consent still reports a separate app/scope verification requirement in Google Auth Platform.
- All 13 tests passed and `npm run build` completed before deployment. Production HTTP checks verified the deployed service response. Live calendar authorization has not been verified.
- Added runtime support for the Google Search Console HTML file challenge. The website deployment script preserves this configuration across releases. Google flagged homepage ownership as the branding issue.
- Website revision `golf-academy-00012-2m6` serves the configured challenge at 100% traffic. Verified that the live file exactly matches Google's challenge. The homepage and privacy page returned 200, and the protected staff session endpoint returned 401.
- All 13 existing tests and the production build passed locally. A separate local HTTP check covered the challenge response, GET and HEAD, rejection of an unrelated challenge path, and the privacy page.
- Google Search Console confirmed ownership of the exact homepage URL under the academy's Google Cloud owner. The Audience page shows `In production`. Branding reverification remains pending during Google's required 24-hour propagation window.

- Added a public privacy policy at `/privacy` and linked it from the homepage footer for Google OAuth branding. OAuth publication is tracked separately from the website release.
- Website revision `golf-academy-00011-7kx` serves the privacy page at 100% traffic. Live checks verified the policy, homepage link, public slots endpoint and staff session protection. All 13 existing tests and the production build passed locally.
- Google Cloud saved the academy homepage, privacy policy and declared Calendar scopes. The project was in Testing and the live calendar was disconnected when that release was checked.

- Added optional date and time selection directly in the enquiry questionnaire. Times are available before the visitor submits the enquiry.
- Added owner-controlled Google Calendar OAuth using PKCE and short-lived state, encrypted client credentials and tokens, primary-calendar free/busy, 30-minute availability, event creation with guest invitation, and cancellation sync.
- Added owner-only calendar connection and weekday settings in the admin area, clear first-time OAuth setup steps, Google testing-mode guidance, and disclosure of requested calendar permissions.
- Simplified the admin calendar setup copy and moved Google testing/permission details into expandable help. Corrected the OAuth callback origin to use the public Cloud Run host, compacted appointment labels into consistent non-wrapping buttons, clarified the optional discussion label, and reduced the cursor ball to 24 px.
- Refined the enquiry spacing and the dimpled golf-ball cursor. Existing enquiry fallback remains usable if calendar access is not connected or unavailable.
- Booking now checks booked intervals during transactional overlap checks to prevent simultaneous reservations for the same time.
- Deployed website revision `golf-academy-00010-tbk` and email worker revision `golf-academy-email-00010-ftx` to `asia-south1`; both report 100% traffic. The Cloud Scheduler email job remains enabled.
- Live HTTPS smoke checks: `/`, `/admin`, `/api/programs`, `/api/album` and `/api/slots` returned 200; unauthenticated `/api/staff/session` returned 401; the OAuth callback rejected a request without valid state. Live Google Calendar authorization is not configured yet.
- Local QE: all 13 automated tests passed and `npm run build` completed. Tests cover compact appointment time labels and the public HTTPS OAuth callback host behind Cloud Run. Live smoke checks confirm `/`, `/admin`, `/api/programs`, `/api/album`, `/api/slots` and the smaller cursor asset return 200; unauthenticated staff access returns 401 and the callback sets a Secure cookie. Browser screenshot QA was unavailable because the browser access host was unavailable; the supplied screenshot informed the targeted layout fixes.
- Owner setup remains: add an OAuth Web client in Google Cloud Console with the callback URI displayed in Admin → Calendar, enter its credentials there, and connect the Google account. Until connected, visitors can submit enquiries without booking a time.

- Added discussion calendar, one-slot reservation transactions and protected calendar management.
- Added the staff workspace with an enquiry inbox, photo editor, program overrides and protected SMTP and recipient settings.
- Added email-verified access requests and review notifications. The owner can grant Power Admin access. Power Admins can suspend regular admins. Only the owner can initiate password resets for staff.
- Verified these paths through nine local tests. Satwik's password is set privately during first-time enrollment.
- The Firestore emulator passed owner enrollment, applicant review and promotion, competing reservations, public booking field restrictions, enquiry updates, and worker delivery leases.

- Added a two-question lesson finder, with suggestions for Golf Foundations, Private Coaching, or Small Group Lessons. The enquiry inherits the visitor's choices.
- Added a three-hole practice green with aim, pace, feedback, and scoring.
- Served the golf-ball cursor as an allowlisted site asset. Kept the native cursor for text entry.
- Reduced display heading size and vertical spacing. Lesson details now contain the full photograph with a viewport height cap.
- Added an academy-branded HTML enquiry notification, including contact details and preferences. Retained the plain text part and visitor Reply-To.
- Fixed compatibility for enquiry requests and retries from older clients that omit the questionnaire. All six automated tests passed, including migration and HTML escaping.
- Added functional and technical specifications, a release runbook, acceptance checks, and requirements for booking and staff tools.

### Production rollout — 30 November 2026

- Deployed website revision `golf-academy-00003-p9w` and email worker revision `golf-academy-email-00003-trt` to `asia-south1`. Both services report 100% traffic on the new revision.
- Confirmed HTTPS responses: `/`, `/admin`, `/golf-cursor.svg`, `/api/album`, and `/api/slots` return 200. Unauthenticated `/api/staff/session` and `/api/staff/enquiries` return 401 as expected.
- Confirmed the `golf-academy-email` Cloud Scheduler job is enabled with a one-minute schedule.
- Production SMTP delivery was not exercised as part of this rollout. Verify delivery separately with an explicitly labeled enquiry and the configured mailbox.

## Established production deployment

- Established a public Cloud Run service for the academy website, a private email worker, and a Firestore database in Mumbai.
- Verified the original production site, three coaching programs, and photo assets.
- A manually submitted deployment enquiry wrote reference `TG-C3DFCB74B7B2F998` and reached the configured Gmail inbox.

## Earlier workspace changes

- Added phone details to the website enquiry form, SQLite and Firestore records, staff CLI, and email data.
- Added a level and goal questionnaire, mobile menu and form layout refinements, timeout handling for program loading, and form focus updates.
- Preserved older enquiries through migrations. Existing SQLite rows can have no phone number, experience, or lesson focus.

## Photo additions

Added a backswing lesson, a group portrait and a putting demonstration to the gallery and homepage rotation. The opening slide stays first. Existing album IDs are preserved.
- Build and 25 local tests passed. Cloud Run routed 100% to website revision golf-academy-00063-xax. Preview and production checks opened the three images in the gallery at 390 and 1440 px, checked their focus settings and verified the opening homepage image. Route and bundle checks passed.
