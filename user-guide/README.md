# Alcovia user guide

This guide explains how to run the local app, use each workspace, complete parent/student flows, operate notifications, and troubleshoot common issues. It describes the current mock-provider build. For component boundaries and API details, see [System design](../system-design/README.md).

> [!IMPORTANT]
> Parent onboarding and app-access URLs contain private, expiring tokens. Share them only with the intended recipient.

## Contents

1. [Start the apps](#1-start-the-apps)
2. [Choose the right entry point](#2-choose-the-right-entry-point)
3. [Admin workspace](#3-admin-workspace)
4. [Parent journey](#4-parent-journey)
5. [Student journey](#5-student-journey)
6. [Razorpay payment page and message inboxes](#6-razorpay-payment-page-and-message-inboxes)
7. [Seed data and local persistence](#7-seed-data-and-local-persistence)
8. [Common troubleshooting](#8-common-troubleshooting)
9. [What this build does not do](#9-what-this-build-does-not-do)

## 1. Start the apps

Install and start <a href="https://www.docker.com/products/docker-desktop/" target="_blank" rel="noopener noreferrer">Docker Desktop</a>, open a terminal in the repository root, then run:

```sh
docker compose up -d --build
```

Open the Client at <a href="http://localhost:5173" target="_blank" rel="noopener noreferrer">localhost:5173</a>, Admin at <a href="http://localhost:5174" target="_blank" rel="noopener noreferrer">localhost:5174</a>, Mocks at <a href="http://localhost:5175" target="_blank" rel="noopener noreferrer">localhost:5175</a>, and API health at <a href="http://localhost:3000/health" target="_blank" rel="noopener noreferrer">localhost:3000/health</a>. Docker Compose starts MongoDB, required system configuration, the backend, and the three web apps. Stop them with `docker compose down`.

Demo data is on by default for local and production Compose deployments. Set `SEED_SAMPLE_DATA=false` in the root `.env` or Coolify environment variables to skip demo records. To remove only the demo records, run `docker compose run --rm seed npm run seed:sample:remove`. Disable sample seeding first if you do not want them restored at the next startup. Required templates, automation settings, and the question flow are preserved.

The sample families include pending setup, app installation and active students. Study logs cover the 14 days before seeding, with missed days, upcoming and missed sessions, notification deliveries and follow-ups. Remove and reseed the sample data to refresh the dates.

The deployed domains are listed in the root README. Use a fresh deployment's configured Admin credentials; local defaults are also documented there. Never put production credentials into this guide or Git.

## 2. Choose the right entry point

| You are…                              | Start here                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin                                 | Admin login at `/`; use the environment-backed Admin username and password.                                                                                               |
| CRO                                   | Admin login, choose **CRO**, request an email code, then enter the code delivered to your email inbox in Mocks. Your CRO account must be active.                          |
| Parent completing setup               | Open the private onboarding link delivered after payment or an Admin trial. It expires and is tied to the family.                                                         |
| Parent/Student signing in             | Use `/login/`, select Parent or Student, enter the registered Indian mobile, and verify the OTP from SMS/WhatsApp in Mocks.                                               |
| Parent/Student arriving from app link | Open `/app-access/?token=...`; it selects the recipient role and prefills the expected number. OTP is still required if the link is opened on a different device/session. |
| Mock message recipient                | Open Mocks, select Email, SMS, or WhatsApp, then choose the account/address that received the notification.                                                               |

Only `/login/` is the general Client sign-in entry. `/parent-onboarding/` requires a secure link; `/student-onboarding/` requires an authenticated student with setup pending. Student question steps stay on `/student-onboarding/`; the URL does not change between steps.

## 3. Admin workspace

### Sign-in and navigation

Admins sign in with the configured environment credentials. CROs use their registered work email and a one-time code. The left navigation changes with role. Admins see all modules; CROs see Overview, Students, Parents, Needs attention, and Engagement only. CRO lists and API access are restricted to assigned families.

The current Admin shell checks an Admin-only session endpoint when the page reloads. A CRO may need to sign in again after refreshing the page.

The notification bell shows persisted staff notifications and updates live while connected. Select a notification to mark it read, or use **Mark all read**. If live updates pause, reopen the bell/page or refresh; the stored notification history is fetched again. Sign out clears the browser's stored session token.

### Overview

Overview summarizes student stages, pending work, and current activity. Use it to identify what needs action, then open Students, Parents, Engagement, or Needs attention to work on individual records. Admin can create a trial from Overview.

### Students

Search/filter the pipeline directory and open a row to see a student's stage, contact details, assigned CRO, and notification history. Admins can:

- **Resend parent link** while parent onboarding is still pending. This generates a fresh secure link and queues delivery.
- **Pause automation** to hold workflow notifications for that student; resume to put held notifications back into the queue.
- Review notification channel, status, time, and failure/retry details.

Resend is a manual override for an eligible pending step; it is not the normal scheduled reminder path.

### Parents

Search the parent/guardian directory by name, email, or mobile. Review linked students, each student's stage, and the assigned CRO. A parent account may have multiple students associated through its contact details.

### CRO Management (Admin only)

Select **Add CRO**, then enter name, work email, Indian mobile number, student capacity, and whether auto-assignment is enabled. Use the directory search/status/availability filters to locate an officer. Open a CRO profile to review workload, assigned students, escalations, and activity. Admins can edit status/capacity/assignment settings and reassign selected students.

Payment-created students use automatic assignment to an eligible active CRO; the parent and student assignment are kept together. Admin trials may be assigned directly. Inactive CRO accounts cannot sign in.

### Needs attention

This is a work queue, not necessarily a student stage. Review:

- Parent link requests after an expired link. Check the family then choose **Send link** to issue a new one.
- Invalid or missing contact information. Correct/review the record and mark it reviewed.
- Failed sends and overdue onboarding/app-install steps. Inspect the delivery history, contact, stage age, channel service status, and automation state.

The attention list is derived from contact issues, link requests, failed delivery, and elapsed stage thresholds. Resolving an item does not automatically edit the parent's contact information.

### Engagement

Review the watchlist for missed study logs, last activity, assigned CRO, and automation state. Admins can pause or resume engagement automation for one student. Use the session form to schedule a future class/mentor session for an active student. Mark an open session completed or cancelled from its row. Upcoming and missed sessions queue messages for the student (when a mobile is present), parent, and CRO.

Study logs are submitted in the Student app. A same-day study log prevents a queued missing-log reminder from being delivered. Repeated inactivity raises a staff escalation after the configured missed-day threshold.

### Notifications

The outbox displays queued, delivered, skipped, paused, and failed workflow messages with their channel and recipient details. Expand a failed row to inspect the error and use **Retry this**, or use the bulk retry for eligible failures. Delivery in this build means a mock inbox message was stored; it does not mean a live carrier/mail provider accepted the message.

### Automation and channel controls

The Automation workspace contains:

- Quiet-hours start/end in IST (`Asia/Kolkata`). Default allowed send window: 8:00 AM–8:00 PM.
- Parent reminder interval and maximum reminder count.
- Daily student study nudge time, parent follow-up delay, missed-day escalation threshold, and mentor reminder lead time.
- Escalation guidance text.
- Email, SMS, and WhatsApp service switches.

Edit values and select **Save changes**. To hold a channel queue, pause that service; messages resume after it is re-enabled. Initial onboarding links, OTPs, app-access messages, and CRO login codes are exempt from quiet hours. Follow-up reminders wait for the allowed window. Pausing a service is separate from student-specific automation pause.

### Questions

The visual canvas represents a deterministic question graph. Select a node to edit it, add question/message nodes, connect each answer to its next node, and use preview to walk through the flow. Save edits as draft; publish only after every required route is connected and the graph validates. The Client displays the next question calculated from the published graph and stored answers; it does not use an LLM to choose branches.

### Templates

Choose a template, select a channel, and edit the content and placeholders. Preview with the provided sample values, then save. A template can be inactive or disabled for a channel; affected queue records are skipped with a reason. System-only OTP and onboarding templates protect required messages from ordinary template editing.

### Simulator

The Admin-only Simulator controls a persisted simulated clock and runs scheduler work when time is advanced. Select a future date and time in IST, use a quick action, or reset to live time. Advancing can deliver mock notifications across the system; resetting does not undo deliveries. The Simulator changes application workflow time, not the operating system clock.

### User guide

The final Admin navigation item opens the in-app guide. Use the topic shortcuts, search field, or **Print guide** to find or share help. The CRO role does not have access to Admin-only documentation or modules.

## 4. Parent journey

1. Complete payment on the standalone Razorpay payment page or wait for Admin to grant a trial.
2. Check the parent email, SMS, and WhatsApp mock inboxes for the secure setup link. Only send it to its intended recipient.
3. Open the link and request the OTP. The mobile shown comes from payment/trial data; enter the code received in SMS or WhatsApp.
4. Submit parent information, then student name, grade, a valid Indian student mobile, and guardian consent. Use a number distinct from other accounts.
5. Both parent and student receive an app-access link. The app-download link points to the configured download destination.
6. On the same browser that submitted the form, **Continue on web** can use the verified parent session. On another device, continue through login; the app-access link selects Parent and prefills the parent number, then OTP verifies it.
7. If the parent setup link is expired, request a fresh link from its expired-link screen. Admin sees the request in Needs attention and sends the replacement.

Parent onboarding links expire after seven days. A new link request is accepted only for a matching pending parent onboarding flow. MongoDB eventually deletes expired token records; if the expired link can no longer be matched, contact the Admin to resend the link from the pending student record. Completed flows cannot be reopened by replaying the old token.

To correct a number or add one to an older record, sign in as the parent, open **Students**, select the student, and choose **Edit mobile** or **Add mobile**. Saving a changed number signs the student out and invalidates old login codes and access links. The student can sign in with the new number.

## 5. Student journey

1. The student receives an app-access link after the parent submits the forms.
2. Open the app-access link; it selects Student and prefills the associated student mobile.
3. Request an OTP and read the code from the SMS/WhatsApp mock inbox. The first OTP request records the app-install signal; the first successful login changes the pipeline stage to Active.
4. On first login, answer the published onboarding questions. Branching is based on previous answers; the student cannot submit a non-current question or an answer outside the configured options.
5. Use Today, Progress, Mentors, Account, and Study log views. Submit a study log with subject, activity, and duration. Parent app users can view linked students, activity, and sessions.

`appInstalledAt` is inferred from the first OTP request; this build does not receive an actual Android/iOS installation callback. The `firstLoginAt` timestamp is set only after successful student OTP verification.

## 6. Razorpay payment page and message inboxes

The Mocks Razorpay tab shows the payment table. Open the standalone [Razorpay payment page](https://alcovia-mock.passifle.com/razorpay) in a new browser tab. It has no Mocks sidebar. Payment is simulated; selecting success/failure does not call Razorpay. For local development, use `http://localhost:5175/razorpay`.

To inspect communication:

1. Open Mocks and choose Email, SMS, or WhatsApp.
2. Select a recipient account or search its email/mobile address.
3. Open the delivered message to see subject/body, timestamp, sender, and secure/action link.
4. For OTP tests, request a new code and use the newest unexpired code for that recipient and role.

An inbox account is created automatically on first delivered message. The email app is a mock receiver, as are the SMS and WhatsApp inboxes. The Admin can pause/resume each channel and simulate a provider failure from service controls.

## 7. Seed data and local persistence

Required system configuration and sample records are separate:

```sh
# Required templates, questions, and settings
docker compose run --rm seed npm run seed:system

# Optional demo family and activity data
docker compose run --rm seed npm run seed:sample

# Remove only demo/sample data
docker compose run --rm seed npm run seed:sample:remove
```

Sample data is included during normal Compose startup by default. Set `SEED_SAMPLE_DATA=false` in the root `.env` or Coolify environment variables to skip it. Sample upserts can overwrite edits to seeded fields. Removal also deletes workflow records associated with sample students, including records created after seeding. Disable sample seeding before removal to prevent samples returning on the next startup. Do not use `docker compose down -v` unless you intend to remove the entire local database volume.

## 8. Common troubleshooting

| Symptom                               | Check                                                                                                                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Admin login fails                     | Confirm `ADMIN_USERNAME` and `ADMIN_PASSWORD` in the deployment/root environment and restart the backend after changing them.                                                  |
| CRO email code missing                | Confirm the CRO email is registered and Active; inspect the Email mock inbox for that exact address; verify Email service is enabled.                                          |
| Parent OTP missing                    | Ensure the onboarding link is valid and belongs to the family; check the parent payment mobile in SMS and WhatsApp mock inboxes.                                               |
| Link says expired                     | Parent setup links last seven days. Submit a link request on the expired page and have Admin send the pending request.                                                         |
| Student cannot request OTP            | Select the correct role and use the mobile supplied for that parent/student. The account must be at App install or Active.                                                     |
| Notification remains queued           | Check channel service pause, student automation pause, scheduled time, quiet-hours hold, and whether its guarded action already completed.                                     |
| Message failed                        | Expand the Admin notification record, inspect attempts/error, confirm recipient/channel, then retry eligible failures. Check whether an alternate-channel fallback was queued. |
| Student does not appear in a CRO view | Check that the student has the expected active CRO assignment and that the signed-in CRO is that assignee. Admin can inspect/reassign from CRO profile.                        |
| Changes disappear after a reset       | Sample removal only removes tagged demo data; `docker compose down -v` removes the entire database. Avoid it for normal shutdown.                                              |
| UI opens but API is unavailable       | Run `docker compose ps`; check backend and Mongo health and `docker compose logs -f backend`.                                                                                  |

## 9. What this build does not do

This build does not charge real cards, verify real Razorpay webhooks, send messages through live SMTP/SMS/WhatsApp providers, install or detect a native app package, or provide high-availability multi-region scheduling. It demonstrates the pipeline and its mock outbox/inboxes with durable Mongo state. See [System design limitations](../system-design/operations-security.md#security-boundaries-and-gaps).
