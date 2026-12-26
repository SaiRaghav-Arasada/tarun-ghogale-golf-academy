# Planned work

Pending release verification: compare Show slots with visitor availability for the same dates on the connected calendar using read-only checks.

Pending release: deploy the staff photo preview and dashboard fixes, then verify the public album and unauthenticated preview protection. Use an isolated environment for staff writes.

Follow up on the [responsive UX review](UX-REVIEW.md), particularly floating chat overlap, small link targets, form text and landscape chat space.

The enquiry time picker, direct Google Calendar integration, staff dashboard and staff approval flow are implemented in the workspace. See the [staff and booking specification](STAFF-AND-BOOKING.md) for the current flows and acceptance criteria and the [change log](CHANGELOG.md) for release status.

Google OAuth branding and homepage ownership are verified. Live calendar consent and notification delivery still need a production check. OAuth can use a configured Cloud Run client or a replacement prepared in the dashboard by a Power Admin or the owner. The Calendar tab is reserved for Power Admins and the owner. It offers Connect or Change Google Calendar and an expandable Google app settings panel. Google Auth Platform still reports a separate app/scope verification requirement. Satwik can promote Tarun from his verified staff account.
