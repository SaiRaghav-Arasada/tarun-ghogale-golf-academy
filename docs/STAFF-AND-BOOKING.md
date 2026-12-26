# Booking and staff access specification

Under Photos, choose a file or expand a photo. Tap the subject or adjust horizontal and vertical focus. Check Gallery, Desktop and Phone previews and use Upload or Save photo. Crops vary with screen shape. Centre focus restores 50% on both axes.

Under Calendar, choose From and Through and press **Show slots**. The end date can be up to 91 days after the start. Expand each day to see visitor availability in India time. Saved appointments have their own controls. Use Google Calendar busy events to block generated times. If availability fails, saved records remain visible.

## Enquiry and Google Calendar booking

The enquiry dialog collects contact information and coaching preferences, then lets the visitor optionally request a free discussion and pick an available date and time before submitting. A selection is reserved and booked as part of the same form submission. The visitor receives one reference and a Google Calendar invitation; the enquiry email and Power Admin inbox include the appointment details. If calendar booking is unavailable, the visitor can still send the enquiry for follow-up.

A Power Admin or the owner connects a Google account from **Admin → Calendar** with one button. Google shows an account chooser and asks the signed-in user to allow access. The normal connection uses a single button. Power Admins and the owner can prepare replacement OAuth credentials under Google app settings. OAuth authorization uses PKCE and short-lived state; the client secret and refresh tokens are encrypted with `ACADEMY_SETTINGS_KEY`. The connected account's primary calendar is used. Availability is generated in 30-minute increments from 9 AM to 5 PM Asia/Kolkata on Monday–Saturday. Existing busy intervals, past slots, and academy reservations are excluded. Event titles and descriptions are never read. New bookings create private events with the visitor as an attendee, and Google sends the calendar invitation. Cancelling a booking in the dashboard removes that event and sends the cancellation notice.

Calendar access needs Google Calendar API enabled, an OAuth consent screen, and a Web application client with the deployed callback URI `https://golf-academy-865049396527.asia-south1.run.app/oauth/google/calendar/callback`. Configure `ACADEMY_GOOGLE_CLIENT_ID` and `ACADEMY_GOOGLE_CLIENT_SECRET` on the website service (store the secret in Secret Manager). Power Admins and the owner can choose a Google account and grant access after configuring the Web client on the server or preparing it in the dashboard. Google documents the [free/busy query](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query), [event creation](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert), and [OAuth web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server).

### Calendar handover

One calendar receives new bookings. Saving replacement Google app credentials stages them without disrupting the active calendar. They take effect after a Power Admin or the owner grants consent successfully. Changing or disconnecting the active calendar requires confirmation. Changes appear in the Calendar panel and the mail worker notifies the other active Power Admins and owner. Coordinate with them before revoking old Google access.

Existing enquiry and slot records stay in place. Existing invitations stay on the calendar that created them, and existing bookings continue blocking their times. The app keeps encrypted authorization for retired calendars to handle those bookings. If an old Google account revokes access, handle its event changes on that original calendar.

## Account lifecycle

1. Open **Staff sign in** from the footer or visit `/admin`. Choose **Request staff access** and enter name, email and a reason. A generic acknowledgement avoids revealing whether the address already has an account.
2. The application emails a single-use, eight-digit verification code. It is valid for 12 minutes with at most six attempts. New code requests are throttled per address and public enrollment has an hourly send limit.
3. Enter the code and choose a password of at least 15 characters. The server verifies the mailbox before saving the password hash. An applicant becomes **Pending**, with neither staff access nor a session.
4. The private email worker alerts the owner and active admins after verification. The notification uses Bcc and identifies the applicant's verified address. It directs reviewers to sign in before reviewing or deciding.
5. A Power Admin or the owner can approve or decline a verified pending application. Approval creates regular Admin access. The server records who made the decision and when. The applicant uses their chosen password to sign in after approval.
6. The fixed owner address, **satwik.kuppili@gmail.com**, completes the same mailbox verification and password setup. The server activates that address as Owner after verification. There is no preset owner password.
7. When Tarun's regular account is active, Satwik opens **Staff access**, selects Tarun and chooses **Make Power Admin**. Tarun signs in again to use the new role.

There is no password in any approval, review notification or reset email. The owner initiates password resets for active staff. Reset immediately invalidates the account's sessions and queues a single-use code to the staff member's verified email. The member chooses the new password on the verification screen. An interrupted reset can request a replacement code on that screen. Password recovery for Satwik's own owner account requires an authorized infrastructure recovery operation.

### Role matrix

| Action | Applicant | Admin | Power Admin | Owner |
| --- | --- | --- | --- | --- |
| Verify email and set own initial password | Yes | Already enrolled | Already enrolled | Yes, at first setup |
| Access staff workspace | After approval | Yes | Yes | Yes |
| Manage enquiries, photos and programs | No | Yes | Yes | Yes |
| Manage Calendar, bookings and Google app settings | No | No | Yes | Yes |
| Update Gmail sender and enquiry recipients | No | No | Yes | Yes |
| Approve or decline a pending verified applicant as a regular Admin | No | No | Yes | Yes |
| View full staff roster | No | No | Yes | Yes |
| Suspend a regular Admin | No | No | Yes | Yes |
| Suspend a Power Admin or restore a suspended account | No | No | No | Yes |
| Reset another staff member's password | No | No | No | Yes |
| Grant or remove Power Admin access | No | No | No | Yes |
| Change the fixed owner | No | No | No | No |

Owner identity is fixed in server code. Account requests cannot set their own role. Password reset, suspension, promotion and demotion invalidate previous sessions. Staff sessions last eight hours, with a randomized token in an HTTP-only cookie, SameSite set to Strict, and Secure when served by Cloud Run. The server checks staff privileges for every protected request. Passwords use salted scrypt hashes. Enrollment codes verify possession of the email address, including the first-time owner setup. Staff use passwords for sign-in. This implementation applies relevant guidance and does not assert NIST certification or an MFA assurance level.

[OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) · [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) · [OWASP email verification guidance](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html) · [NIST authentication and email verification guidance](https://pages.nist.gov/800-63-4/sp800-63b.html)

## Dashboard

| Panel | Behavior |
| --- | --- |
| Calendar | Connect or change the Google account using one button, review existing bookings and manage exceptional legacy slots. Routine availability comes from primary-calendar free/busy. |
| Enquiries | List newest first with a button for older pages. Search loaded results and filter by status. Open a record to see the phone, experience, practice goal, program and message. Set status and a private follow-up note. |
| Photos | Choose All photos, Hidden or Published under Photo visibility. Each summary shows the photo and its saved status. To restore one, open the row, clear **Hide from the public album** and select **Save photo**. It moves to Published. Hiding removes the entry from the gallery and slideshow. Original bundled files can still be reached at their static URLs.  Upload a photo with title, alternative text, caption, category and sort order. Edit or hide a bundled or uploaded album photo. The browser converts supported input images to JPEG at a maximum dimension of 1500 pixels and a maximum stored size of 600 KB. |
| Programs | Leave duration blank for variable-length lessons or enter 10–180 minutes.  Edit the three existing programs' names, descriptions, introductions and estimated lesson durations. The recurring discussion schedule uses its own 30-minute duration in Google Calendar. |
| Email settings | Set up to ten notification recipients and optionally set a Gmail sending address and its app password. A blank sender and password leave the current sender in place. The email worker reads the latest settings at delivery time. Staff cannot retrieve the saved password. |
| Staff access | Review verified pending applicants. Power Admins and the Owner see the full roster. The Owner can manage elevated access, initiate resets, and restore suspended accounts. |

Enrollment codes, reset codes and staff-review notices use the deployment's private SMTP configuration and ignore enquiry email overrides. The initial enquiry mailbox is the owner's configured address. Multiple recipients are addressed with Bcc. A new enquiry is saved before email is attempted.

## Acceptance checks

- A local or test SMTP worker receives an enrollment notice containing one fresh code.
- A verified applicant remains unable to sign in until a reviewer approves the request.
- An active admin can approve a pending applicant. They cannot reset passwords or promote anyone.
- The owner can promote the correct approved account. The new role takes effect in a new session.
- A Power Admin can suspend regular admins but cannot modify the owner or another Power Admin.
- Owner-started resets invalidate existing sessions, preserve the recipient's role after reset, and only succeed once.
- A concurrent reservation for one slot gets one confirmation. Public results expose time and status only.
- The enquiry dialog loads available 30-minute slots from the connected primary calendar before submission. A chosen slot is reserved once, creates a private Google event with a guest invitation, and is included in the enquiry record and email.
- A busy, past, disabled-day, already-booked, or out-of-window slot is never returned as available. Concurrent booking attempts cannot reserve the same interval.
- Cancelling a connected-calendar booking removes its Google event and notifies the guest. Calendar disconnect does not silently delete existing Google events.
- An enquiry remains readable in the dashboard after changing its status. A hidden uploaded photo returns 404 from the public photo endpoint.
- The mail endpoint exposes recipients and sender details but has no password value in its responses.
