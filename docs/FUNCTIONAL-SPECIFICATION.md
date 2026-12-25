# Functional specification

This document describes the current project source. See the change log for the version verified in production.

## Purpose and audience

The site introduces golf coaching with Tarun Ghogale in Pune. A first-time visitor can learn what to expect, browse coaching options, and send a request. A returning golfer can identify a specific practice goal and submit it with their contact details. Academy staff receive the request by email and follow up to agree on availability and fees.

## Visitor screens and controls

The homepage contains the coaching introduction, featured photographs and About Me biography. Programs, Gallery and Contact Us use `/programs`, `/gallery` and `/contact`. The lesson finder, coaching steps and putting challenge live on Programs.

| Section or control | What visitors can do | Expected result |
| --- | --- | --- |
| Navigation | Open About Me, Book a Session, Programs, Gallery, or Contact Us. | The links run across the top on larger screens and open from a Menu button on the left at 840 px and below, with icons and full labels. About Me leads to the homepage biography. Book a Session opens the lesson enquiry from each page. |
| Home | Read the coaching introduction, start a booking enquiry, or browse featured photographs. | The slideshow opens with a golfer finishing a swing above a sunlit fairway, rotates through the featured shots and public album, and wraps in both directions. Visitors can pause, play, or browse manually. Rotation pauses on mouse hover, offscreen, in hidden tabs, and while a site dialog is open. Manual browsing, keyboard focus on the controls, and a reduced-motion preference switch off autoplay. |
| Lesson finder | Choose an experience level and a coaching interest. | A lesson scorecard lists the visitor’s goal, recommended program, and first practice activity. The enquiry opens with their answers filled in. |
| Ask the Caddie | Adults can describe a coaching goal and share their name, email address and phone number in the same chat. | Google Cloud Gemini detects the language of the message, extracts the enquiry details and lets the Caddie ask for missing fields in that language. The roomy, responsive chat offers a review action in the transcript. The visitor reviews the editable English form and selects **Send lesson enquiry** to confirm. The chat footer links to Privacy for age and processing details. The chat and its review omit scheduling. The Caddie explains a suitable coaching option and asks about an unclear goal once. Visitors can ask about costs and times, browse without sharing contact details or continue in the editable form after any response. Fees and availability require academy confirmation. The chat never submits an enquiry. |
| Coaching programs | Filter by playing level and open Golf Foundations, Private Coaching, or Small Group Lessons. | Each program uses an academy coaching photo on its card and shows the full photo alongside an introduction, practice topics, and a program-specific enquiry action. |
| About Tarun | Read Tarun’s background and follow the cited career links or his Instagram and LinkedIn profiles. | The biography, portrait, and coaching photo remain visible while the programs load. |
| Putting challenge | Adjust aim and pace across three practice greens. | The game reports the result, counts putts, and lets the visitor advance after making each putt. |
| How coaching works | Read the coaching process and send a lesson enquiry. | The enquiry opens with the program choice available. |
| Enquiry and discussion booking | While completing the enquiry, optionally select an available date and 30-minute discussion time alongside contact details and lesson preferences. | A selected time is reserved and booked in the connected primary Google Calendar as part of the enquiry submission. Busy times are filtered. The form loads times on demand, clears a taken selection, and offers a retry if the calendar fails. Google sends the attendee invitation. If calendar booking is unavailable, the enquiry can still be sent without a time. |
| Privacy policy | Open Privacy policy from the homepage footer. | The public page explains enquiry storage, Google Calendar access and how to contact the academy about personal information. |
| Photo album | Filter academy coaching, clinic, and course photographs by subject, or follow “Connect to see more moments on Instagram.” | The photo viewer shows the full image and its caption, with dates and original social posts when available. It supports previous and next controls and keyboard arrow keys. |
| Contact Us | Start a coaching enquiry, open directions, or read first-lesson FAQs. | The enquiry opens with the program choice available. Directions open in Google Maps. |
| Install web app | Open **Install web app** in the footer, then use the install button when offered or follow the browser instructions. | The installed Tarun Golf app opens the academy homepage in a standalone window on supported browsers. An offline launch prompts visitors to reconnect. Coaching, enquiries, bookings and staff access use the live site. |

## Lesson finder

The finder asks about playing experience and what the visitor wants to work on. It only shows a recommendation after both answers are present and the matching program exists in the loaded catalog.

| Interest | Experience | Suggested program |
| --- | --- | --- |
| Feel ready to play | New to golf or knows the basics | Golf Foundations |
| Learn with friends | Any offered level | Small Group Lessons to practise the fundamentals together |
| Feel ready to play | Plays regularly | Private Coaching |
| Improve my swing or sharpen my short game | Any offered level | Private Coaching |

The enquiry opened from the finder carries over the program and experience. It also carries over a matching practice focus. Learning with friends selects the small group program and leaves the optional practice focus open. Visitors can edit their choices before submitting. The finder suggests a starting point for a conversation with the coach.

## Putting challenge

- The opener is flat. The second hole breaks right and the last hole breaks left. The cup moves farther away on each hole.
- Aim is adjustable from 25° left to 25° right. Pace is adjustable from 15% to 100%.
- The visitor can retry a missed putt from the same position. Feedback identifies a short, long, left, or right miss.
- After a holed putt, the next-hole control becomes available. The putt count carries over between holes.
- The final score shows the number of putts. Play again resets the score and returns to the opening green.
- The challenge uses native keyboard and touch controls. The result is available as text, and reduced motion disables the rolling animation. Scores live in the page and reset upon reload.

## Lesson enquiry

### Inputs

| Field | Visitor form behavior |
| --- | --- |
| Name | Required. Up to 80 characters. |
| Email | Required. Uses email input and autocomplete. Up to 254 characters. |
| Phone number | Required. Uses telephone input and autocomplete. Formatted numbers are normalized to 7–15 digits with an optional leading plus. |
| Golf experience | Required choice between new to golf, knows the basics, and plays regularly. |
| Lesson focus | Optional choice for getting started, full swing, short game and putting, course play, or consistency and scoring. |
| Program | Optional. The default is Help me choose. A program card or the lesson finder can preselect it. |
| Message | Optional. Up to 700 characters for goals, group size, or preferred date. |
| Discussion time | Optional. First enable “Yes, show me available times”, choose an available date and one 30-minute time from the next 30 days. Times are 9 AM–5 PM Asia/Kolkata, on admin-selected weekdays. |

### Submission and outcomes

1. On opening the form, the page requests public availability for the next 30 days. It shows date and time controls only after the visitor enables optional discussion booking.
2. The visitor submits their details, questionnaire, and optional selected time. The server reserves the interval transactionally, creates the Google event, saves the enquiry with booking details, and returns a receipt. Google sends the invitation to the visitor.
3. If a number or experience choice is rejected by the server, the form shows an error by that field and moves focus to it. Other failures appear inside the form. Entered values remain available for a retry.
4. Retrying the same data in the open form reuses its request key. If the first submission was already accepted, the server returns the existing reference.
5. A confirmed discussion shows a brief ball-drop animation next to the receipt. An enquiry without a time shows a static flag. Reduced motion uses a static graphic for either result. The receipt can be closed with Done. The dialog can also be dismissed through its close button or Escape.

### Staff workflow

Staff receive an academy-branded HTML notice with the reference, India Standard Time, contact details, preferences, and visitor message. The email includes a plain text copy for mail clients that use it. Reply addresses the visitor using the Reply-To header. The server saves the enquiry before presenting the receipt or attempting email delivery.

Active staff can review enquiries in the dashboard, add private notes and update the follow-up status. The local CLI also works with its SQLite database. Regular Admins see Enquiries, Photos and Programs. The owner and Power Admins also manage the shared calendar, Google app settings, email settings and staff access. [Staff and booking specification](STAFF-AND-BOOKING.md)

## Responsive and accessibility behavior

Instrument Serif gives the brand, hero, coach profile, section headings, and dashboard a shared style. Display type uses a compact scale and tighter margins, with smaller sizes on phones. The coach profile uses a close crop of Tarun’s face and upper body. The site uses touch-sized controls, native form inputs with higher-contrast borders, input labels, visible focus outlines, and a navigation skip link. The mobile menu starts closed. The left Menu button opens a scrollable panel over full-width content. Tap outside, select an option or press Escape to close it. The Caddie launcher sits at bottom left. On phones, the hero photo appears above the introduction, booking uses a full-width button, and the gallery presents one photo per row. Navigation scrolls within short viewports and returns focus to the mobile menu trigger after a menu booking or the desktop booking button when the enquiry closes. The enquiry opens from the bottom on small screens. Lesson details fit the full image within a viewport-based height cap. Fine-pointer devices can display the dimpled golf-ball cursor. Text entry retains the native selection cursor.
