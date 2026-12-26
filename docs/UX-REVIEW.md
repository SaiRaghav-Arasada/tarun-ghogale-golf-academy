# Website and mobile UX review

## Release and scope

The reviewed Caddie release is live. The changes recommended below are review findings for the next design pass. Measurements use CSS pixels. A 44 px target here is a design goal for a comfortable tap. Icon artwork can be smaller inside the button.

The browser review covered Home, Programs, Gallery, Contact Us, Privacy and staff sign-in. Public checks included the mobile menu, enquiry form, Caddie, program details, photo viewer, keyboard navigation and responsive layout. The six staff tabs were checked locally with fictional session data and simulated responses. The staff check covers layout and navigation, without exercising privileged actions on live records.

## Priorities for the next pass

| Priority | Finding and impact | Recommended change and acceptance check |
| --- | --- | --- |
| 1 | At 390 px the fixed Caddie button covers part of the About Me heading and portrait on first load. It can cover the center of a link as it scrolls past. At 740 × 320 the booking button can also cross that area. The launcher cleared the footer at the end of the tested scroll. | Reserve space for the launcher in the mobile header or dock. Test touch and keyboard at the top, intermediate scroll positions and footer, including landscape. Keep a visible route to chat. |
| 1 | The Caddie Privacy link measured 15–16 px high. Photo viewer Previous and Next links were 30 px high. The outside edges of small links are easy to miss. | Increase the clickable area of standalone links to at least 44 px high using padding. Use clear arrow buttons in the viewer. Check long captions, visible focus and swiping or tapping through the album. Keep the Privacy destination accessible. |
| 1 | At 740 × 320 the chat transcript had 119 px of visible height. A visitor can lose sight of the last question while composing a response. | Compact the landscape header and vertical gaps. Keep the current reply, text field, send action and review reachable when the keyboard opens. Test with the physical phone keyboard and longer translated replies. |
| 2 | The Programs filter used 15 px text. Several staff fields used 14 px. The enquiry and chat inputs were already 16 px. | Set phone text-entry fields and selectors to at least 16 px. Verify that focusing a field keeps the label and action visible and that the selection fits at 320 px. |
| 2 | Mobile staff tabs scroll horizontally at 320 and 390 px. Some staff controls measured 36–42 px. | Make the additional sections discoverable and keep the selected one visible. Increase short standalone controls to 44 px. Check with real-world lengths of synthetic account names and enquiry notes. |
| 3 | Phone menu artwork measured 24 px inside a 48 px control and section icons measured 22 px. Carousel artwork measured 19 px inside 44 px buttons. Gallery plus icons were 19 px inside full-photo targets. A contact FAQ plus measured 27 px alongside 19 px symbols. | Keep the large hit areas. Use a consistent 20–22 px visual size for action glyphs and 24 px for Menu. Preserve small decorative chevrons. Check optical weight and alignment on the light and dark backgrounds. |

## What worked

- The main public pages fit the tested widths without page-level horizontal overflow. The phone menu gave the content its full width while closed. Menu dismissal, booking focus return and the Caddie privacy link passed the live navigation checks.
- The chat close and send targets measured 44 and 48 px high. The booking and chat fields measured 16 px. Preserve these sizes.
- Keyboard traversal of the homepage did not find a focused control whose center was hidden by the sticky header or Caddie. The scroll-position findings above came from a separate test that aligned controls to the bottom of the viewport.
- Live Gemini prepared an editable private-coaching enquiry from a fictional English conversation. Staging also handled Hindi and Marathi. Review created no enquiry or calendar event.

## Coverage and limits

Local layout profiles included 320, 390, 740, 841 and 1440 px widths. Additional public checks covered 768 and 1024 px. WebKit used an emulated iPhone profile. Chromium covered narrow portrait, short landscape, tablet and desktop widths. The review measured visible controls and inspected representative screenshots. Physical devices, screen-reader use, a full contrast audit, populated real staff accounts, delivery and completed bookings remain unverified in this pass.

Repeat the public and fixture checks after each fix using the [QA guide](OPERATIONS-AND-QA.md). Include large text and a phone keyboard, a rotated phone with chat open, a long gallery caption and keyboard navigation through the sticky controls.
