# Manual system walkthrough

The walkthrough on 15 December 2026 used a separate Docker Compose project and synthetic accounts. The regular local stack and production were not modified.

## Journeys checked in the browser

| Area              | Checks                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checkout          | Invalid input, failed payment, retry, successful payment, and the resulting payment and notification records.                                                                                                   |
| Parent onboarding | SMS OTP, incorrect OTP rejection, parent and student forms, web continuation, and access from a separate browser tab.                                                                                           |
| Student app       | Role and mobile validation, first login, a published question branch, multiple interests, study log, progress and mentor views.                                                                                 |
| Admin             | Overview metrics, student and parent directories, saved onboarding responses, notification filters and pagination, mentor scheduling, template creation and previews, question preview, and simulator controls. |
| CRO               | Email OTP, session reload, assigned-only student and parent searches, and staff notifications.                                                                                                                  |
| Delivery          | Paused email stayed queued while SMS and WhatsApp delivered; resuming email released the queued message.                                                                                                        |
| Link recovery     | An expired synthetic link produced a request in Admin. Sending a replacement delivered a new link that required OTP. An unknown link could not be matched.                                                      |
| Mock services     | Inbox messages and links, payment records, and payment search and status filters.                                                                                                                               |

## Fixes made during the walkthrough

- A failed checkout retry now uses a new payment attempt key and displays the status returned by the API.
- CRO sessions now validate through a staff endpoint when the page reloads.
- Parent OTP verification now issues a short-lived browser grant bound to the onboarding link. Copying a verified link into another browser no longer opens the form without OTP.
- Parent student cards open a detail view with the linked student’s activity.
- Mock payment search and date and status filters now work; payment details can be expanded.
- The question preview has an accessible close button and supports Escape. Frontend HTML is revalidated after deployment so browsers pick up new bundles.

## Remaining limitation

Student mobile is currently optional during parent onboarding. Without it, the student cannot request a login OTP, and the parent app has no way to add it later. A follow-up contact entry flow is needed for those records.

## Automated checks

The backend suite and Mongo integration suite supplement the manual walkthrough. The integration browser suite also covers a backend restart, CRO access, and checkout through parent onboarding. Its uptime test runs for five minutes by default; this does not establish multi-day uptime or real provider delivery.
