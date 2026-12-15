# Architecture decisions and Q&A

This guide explains how Alcovia works and why we built it this way. It is for anyone joining the project, changing a feature or reviewing a design. Each answer starts with the main idea and gives an example or a limitation.

The current build uses **mock payments and messages**. A mock simulates a real service so we can see what would happen without charging money or sending messages outside the app. Suggestions for future work are marked as such.

**Related guides:** [Architecture](architecture.md) · [Workflows](workflows.md) · [Data model](data-model.md) · [Operations](operations-security.md)

> [!TIP]
> Choose a section below, then select a question to expand its answer. Each section opens with its first answer visible.

## Contents

| Section | What you will find | Questions |
| --- | --- | ---: |
| [01 · Technology choices](#1-technology-choices) | Why we chose the tools and app structure. | 9 |
| [02 · Keeping data correct](#2-keeping-data-correct) | How we handle restarts, duplicates and saved state. | 7 |
| [03 · Messages and timing](#3-messages-and-timing) | Reminders, quiet hours, retries and fallback. | 8 |
| [04 · Security and access](#4-security-and-access) | Links, sign-in, roles and privacy. | 6 |
| [05 · Student questions and AI](#5-student-questions-and-ai) | Question rules, publishing and AI options. | 4 |
| [06 · Growth and future changes](#6-growth-and-future-changes) | Scaling, live providers and system changes. | 8 |
| [07 · Using and operating the system](#7-using-and-operating-the-system) | Daily operations, metrics and version one limits. | 6 |

<details>
<summary><strong>Glossary · Words used in this guide</strong></summary>

| Word        | Meaning                                                            |
| ----------- | ------------------------------------------------------------------ |
| API         | The URLs an app calls to read or change data on the backend.       |
| Backend     | The server that checks requests, runs rules and saves data.        |
| CRO         | Customer Relations Officer, the staff member assigned to a family. |
| OTP         | A short, one time code used to verify a phone or email.            |
| Queue       | A saved list of work waiting to be done, such as messages to send. |
| Worker      | Code that reads queued work and processes it in the background.    |
| Scheduler   | Code that checks when reminders or other jobs are due.             |
| Transaction | A group of database changes that all succeed or all fail together. |
| Webhook     | A request one server sends to tell another about an event.         |

</details>

## 1. Technology choices

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q01 · Why use React?</strong></summary>

React helps us build screens from small pieces called components. For example, we can reuse a form field or a table in several screens. The Client, Admin and Mocks apps all use React, so developers can work with familiar tools across the project.

React has a large community and many tools. AI coding tools can also help with familiar patterns, but a developer must review their changes. We still need to choose how navigation, data and accessibility work.

</details>

<details>
<summary><strong>Q02 · Why did we use a website for the Client?</strong></summary>

A website is enough for this demo. A parent or student can open a link and try the flow on a phone or computer without installing anything.

We use React for the Client, so a future React Native app could reuse the API calls, validation rules and much of the screen design. The web screens and styles still need to be adapted for native components before we can build an Android APK. This project does not include an APK.

The website cannot tell whether someone installed an app. We record the first student OTP request as a sign of app access and the first successful OTP login as activation. These are two different events.

</details>

<details>
<summary><strong>Q03 · Why use MongoDB?</strong></summary>

MongoDB stores data in documents. A student profile can hold nested answers and preferences. Messages can have different fields for email, SMS and WhatsApp. We store growing histories, such as study logs and notifications, in separate collections.

MongoDB can group related changes in a transaction: either all changes succeed or none do. This helps when creating a payment and its onboarding records.

Parents, students and CROs still have relationships. MongoDB does not enforce all of those links for us. We must check them in the backend. PostgreSQL would also be a good choice, especially if complex reports and database-enforced relationships became central.

</details>

<details>
<summary><strong>Q04 · Why use Node.js and Express?</strong></summary>

The backend often waits for a database or message service. Node.js can handle other requests while it waits. Express helps us define URLs and run common checks, such as checking who is signed in.

JavaScript across the apps and backend makes it easier to move between them. Long calculations can still block other requests. If we add heavy work, we can move it to a separate worker.

</details>

<details>
<summary><strong>Q05 · Why use one backend?</strong></summary>

One backend keeps payment, onboarding and message rules in one place. It also makes it easier to save related changes together.

The code separates routes, controllers, services, models and background jobs. The message worker and reminder scheduler currently run in the same process as the API. If that process stops, all three pause until it restarts. We can move the jobs into separate processes when needed.

</details>

<details>
<summary><strong>Q06 · Why have three frontend apps?</strong></summary>

Parents and students use the Client. Staff use Admin. Operators use Mocks to simulate payments and read messages. Each app has its own screens.

All three call the same backend. This keeps permissions and workflow rules in one place. Browsers never connect directly to MongoDB.

</details>

<details>
<summary><strong>Q07 · Why use HTTP APIs and Mongoose?</strong></summary>

The apps send HTTP requests and receive JSON data. The backend checks the request and returns the result.

Mongoose helps organize MongoDB models and indexes. The schemas in this project allow some flexibility, so the backend must still validate inputs. An index helps MongoDB find records without reading the whole collection.

</details>

<details>
<summary><strong>Q08 · Why use Docker Compose?</strong></summary>

Compose starts the backend, frontend apps, database and seed step in a known order. A database volume keeps local data when containers are recreated.

The local MongoDB setup uses one replica set member so transactions work. One member cannot keep the database available if its host fails. A shared deployment needs backups and a tested restore process.

</details>

<details>
<summary><strong>Q09 · Why separate required data from sample data?</strong></summary>

Templates, question flows and automation settings are needed to run the app. Sample families and activity are only for demonstration.

System seeding adds missing defaults without replacing operator edits. Sample seeding is on by default in Compose and can overwrite edits to sample fields. Set SEED_SAMPLE_DATA=false before removing samples if you want them to stay removed. Cleanup also removes later workflow records tied to sample students.

</details>

## 2. Keeping data correct

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q10 · How do we prevent duplicate payments or trials?</strong></summary>

Each request carries a unique key for the event. MongoDB allows only one payment with that key. If the same request arrives again, the backend returns the existing result.

A captured mock payment and an Admin trial start the same onboarding process. Pending and failed payments do not start it. A real payment integration must also verify the provider's event and payment identity.

</details>

<details>
<summary><strong>Q11 · What happens if the server restarts during onboarding?</strong></summary>

The database keeps the student's stage, saved answers and queued messages. When the backend starts again, it reads that state and resumes due work.

Related payment writes use a transaction. Form updates check that the student is still at the expected stage. A restart can delay work, so the worker also recovers messages left in progress.

</details>

<details>
<summary><strong>Q12 · What if a message was saved just before the worker crashed?</strong></summary>

The mock worker checks whether the message already exists before creating another one. If it does, the worker updates the notification record to match.

A real provider may accept a message before we save its reply. We would use the provider's duplicate protection when available and check its delivery status before retrying. We cannot guarantee exactly one delivery across every external network.

</details>

<details>
<summary><strong>Q13 · How do we avoid duplicate reminders?</strong></summary>

The scheduler saves a count and a unique key for each reminder. It updates the count only if the student is still eligible. The worker claims one queued record before sending it.

These checks help when the same job runs twice. Before running many scheduler copies, we would also give one scheduler ownership of each batch of work.

</details>

<details>
<summary><strong>Q14 · How does Admin know the current stage?</strong></summary>

The backend saves the stage when an action succeeds. The path is Parent onboarding, Student details, App install and then Active after the first student login.

Question completion is tracked separately. Needs attention usually lists work that needs a person; it does not change the student's stage. Stage timestamps show how long the student has been there.

</details>

<details>
<summary><strong>Q15 · Why store study logs and notifications separately?</strong></summary>

These records grow as a student uses the app. Separate collections let us search recent logs or failed messages without loading the whole student profile.

Each record points to the student. We need to keep those links correct and decide how long to retain old records.

</details>

<details>
<summary><strong>Q16 · What if two screens show different information?</strong></summary>

Check the saved record first. The backend owns the stage and timestamps; screens display that data and may need to refresh.

Compare the student's stage, completion times and notification history. A queued reminder is checked again before sending, so a completed action can stop it.

</details>

## 3. Messages and timing

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q17 · What happens to a reminder due at 10 PM?</strong></summary>

With the default settings, it waits until 8 AM IST the next day. The worker checks the time in India, even if the server runs in another country.

Initial onboarding links, app access messages and OTPs are sent without waiting for quiet hours. A paused channel can still hold delivery. This is a deliberate exception so people can start signing in immediately.

</details>

<details>
<summary><strong>Q18 · Why remind every four hours and stop after three reminders?</strong></summary>

Four hours matches the assignment. Three reminders is our starting limit to avoid repeatedly interrupting a family.

Admin can change the interval, allowed hours and limit. When the limit is reached, automatic reminders stop and the CRO gets a follow-up item. Review completion rates and complaints before changing the limit.

</details>

<details>
<summary><strong>Q19 · What if the parent finishes before a reminder is sent?</strong></summary>

The worker checks the action again before delivery. If the parent already submitted the form, it skips the reminder.

The same idea applies to first login and study logs. A manual resend is for a step that is still pending.

</details>

<details>
<summary><strong>Q20 · What happens when a channel is paused?</strong></summary>

Messages for that channel wait in the queue. When Admin resumes it, the worker checks whether each message is still needed and whether the time is allowed.

Pausing one student's automation is a separate control. If a login code expires during an outage, the person should request a new one.

</details>

<details>
<summary><strong>Q21 · How do retries and fallback work?</strong></summary>

A failed send is tried again after a longer wait. The default is three attempts. If a backup channel is configured, the worker creates a separate message for that channel after the final failure.

Admin can see failures and retry eligible messages. Not every message has a useful backup channel.

</details>

<details>
<summary><strong>Q22 · How could WhatsApp be tried first, then email?</strong></summary>

We could set a channel order for each action. Try WhatsApp first and use email only if WhatsApp fails and the action is still needed.

Check consent and the email address first. If WhatsApp may have delivered the message but did not reply, check its status before sending email. Today the initial onboarding flow queues several channels.

</details>

<details>
<summary><strong>Q23 · How could each parent have different quiet hours?</strong></summary>

Save the parent's time zone and allowed hours. If they have no preference, use the default settings.

Check the preference just before sending. Test windows that cross midnight and changes made while a message is waiting. Decide which urgent messages may bypass the window.

</details>

<details>
<summary><strong>Q24 · Why include a Simulator?</strong></summary>

The Simulator lets an Admin move workflow time forward to see reminders and escalation without waiting hours.

It saves the simulated time in the database. It does not change the computer's clock. Reset it after use, and use demo data when exploring time changes.

</details>

## 4. Security and access

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q25 · How are onboarding links protected?</strong></summary>

The backend creates a random link and saves a hash of its token in the token record. A hash is a one-way value used to check the token. The link expires and belongs to a specific family flow.

The parent must also verify the mobile number from payment or trial. Full links are stored in notification and mock inbox messages, so those records must be protected. If MongoDB has removed an expired token record, Admin can resend from the pending student record.

</details>

<details>
<summary><strong>Q26 · Why ask for an OTP when the link is private?</strong></summary>

A link can be forwarded. A short lived one time password (OTP) checks that the person also has access to the registered phone.

The backend creates and checks the code and limits attempts. App access links fill in the role and phone. A different device still needs an OTP. The parent can continue on the browser that just completed onboarding if its session is valid.

</details>

<details>
<summary><strong>Q27 · How do we keep parent, student and CRO data separate?</strong></summary>

The backend checks the signed-in role and limits which records it returns. A student sees their own data. A parent sees linked family data. An active CRO sees assigned students and their families.

Hiding a menu is not enough. The API must enforce these checks on every private request.

</details>

<details>
<summary><strong>Q28 · Does signing out end the session on the server?</strong></summary>

The current screen removes the token from the browser. The saved server session remains valid until it expires.

A production version should revoke sessions on sign out. The current Admin app also checks an Admin only endpoint on reload, so a CRO may need to sign in again.

</details>

<details>
<summary><strong>Q29 · What if someone keeps requesting codes?</strong></summary>

The backend checks that the role and phone match a registered account before issuing a code. Codes expire and have attempt limits.

For a public deployment, add request limits at the network edge and monitor unusual activity. Keep mock inboxes private: they contain the codes.

</details>

<details>
<summary><strong>Q30 · What needs to change before a real public launch?</strong></summary>

Replace demo credentials, protect or remove mock endpoints, and connect real payment and message providers. Use HTTPS, secure secrets, backups and monitoring.

Also review data access and retention for teenagers. Consider secure cookies, server side session revocation and separate Admin accounts.

</details>

## 5. Student questions and AI

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q31 · How does the next question get selected?</strong></summary>

Admin publishes a set of questions and rules. The backend uses the student's answers to choose the next question.

For example, if a student says they are not preparing for an exam, the next step skips exam questions. The backend checks each answer before saving it.

</details>

<details>
<summary><strong>Q32 · Why use rules instead of an AI model?</strong></summary>

Rules let us check every path before publishing. The same answer leads to the same next question, so the team can explain and test the result.

AI could help draft questions or summarize answers for an Admin to review. It should not invent a student's answers or change the published path without approval.

</details>

<details>
<summary><strong>Q33 · What if Admin changes the questions halfway through?</strong></summary>

When a student starts, the backend saves a copy of the published flow for that student. They finish using that copy.

New students get the newly published version. Moving existing students to a new version would need a clear plan for their saved answers.

</details>

<details>
<summary><strong>Q34 · How do we prevent broken or looping questions?</strong></summary>

Before publishing, the backend checks the question links and rejects invalid paths or loops. During onboarding it also checks that an answer belongs to the current question.

Use Preview to try different answers before publishing.

</details>

## 6. Growth and future changes

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q35 · What might break first at 10,000 students?</strong></summary>

Message bursts and repeated scheduler scans are likely pressure points. The first problem depends on how many students act at once and how fast providers accept messages.

Measure how long messages wait, how long each scan takes and how fast the API responds. Check database indexes and process work in small batches before adding more infrastructure.

</details>

<details>
<summary><strong>Q36 · Do we need RabbitMQ and Redis now?</strong></summary>

Not necessarily. MongoDB already stores the message queue. First measure whether it handles the expected load.

RabbitMQ could distribute messages to more workers. Redis could help with caching or request limits. Neither removes the need to prevent duplicates. If we add a broker, save the event with the database change first so a crash cannot silently lose it.

</details>

<details>
<summary><strong>Q37 · How could we handle 100,000 students?</strong></summary>

Separate the API, scheduler and message workers so each can grow independently. Give workers small batches and limit sends to what each provider can handle.

Measure database queries, archive old history when appropriate and coordinate scheduler ownership. Use shared messaging for live staff updates across API copies. Load test before choosing the number of servers.

</details>

<details>
<summary><strong>Q38 · How would real Razorpay payments work?</strong></summary>

Razorpay would send a server notification called a webhook. Verify its signature and payment status, then start the existing onboarding process using the provider's payment identity to prevent duplicates.

A success screen in the browser is not proof of payment. Check unclear cases with the provider. The current checkout is simulated.

</details>

<details>
<summary><strong>Q39 · How would real message providers work?</strong></summary>

Add a small adapter for each provider. The worker would call it to send a message while the workflow decides who should receive it and when.

Save provider message IDs and handle delivery reports, bounces, timeouts and rate limits. Do not put OTPs or private links in logs.

</details>

<details>
<summary><strong>Q40 · How would live staff notifications work across several servers?</strong></summary>

The current live stream runs inside one backend process. With several copies, use shared messaging so each server can notify its connected staff.

Keep the saved notification list in MongoDB. After reconnecting, the browser can fetch it again. Every stream must still check who is allowed to see each event.

</details>

<details>
<summary><strong>Q41 · What if a provider times out after accepting a message?</strong></summary>

A timeout does not tell us whether the message arrived. Retrying immediately could send it twice.

Use a stable request key if the provider supports one. Check the provider's status or delivery callback before retrying. If the outcome stays unknown, choose a policy that fits the message and record the risk.

</details>

<details>
<summary><strong>Q42 · What should we measure before adding new tools?</strong></summary>

Track the oldest waiting message, send rate, failures, retries, scheduler time, database query time and API response time.

Test a burst at 8 AM when quiet hours end. If workers are idle because the provider limits sends, adding database servers will not fix the delay.

</details>

## 7. Using and operating the system

[↑ Back to contents](#contents)

<details open>
<summary><strong>Q43 · How does an operator recover from a failed message?</strong></summary>

Open Notifications and inspect the channel, recipient, error and attempts. Correct contact details if needed, then retry an eligible failure.

Needs attention shows failed sends, link requests and stalled work. Pause a channel during an outage. Check that the action is still needed before resending.

</details>

<details>
<summary><strong>Q44 · How do we know a student installed the app?</strong></summary>

We do not know from the website. The first OTP request is a sign that the student started access. A successful login is the stronger sign that they are active.

A native app could report an authenticated activation event. Do not count an OTP request as a confirmed installation.

</details>

<details>
<summary><strong>Q45 · What happens after onboarding?</strong></summary>

The scheduler checks for daily study logs. If one is missing, it nudges the student, then the parent after a delay. Repeated missed days alert the CRO.

The defaults are 6 PM IST for the student nudge, four hours before the parent follow-up and three missed days before escalation. Session reminders and missed sessions also use the message queue.

</details>

<details>
<summary><strong>Q46 · Why notify the CRO?</strong></summary>

The CRO can help when reminders alone do not move the family forward. The notification includes the student and the reason for follow-up.

The CRO can inspect the history before acting. Review whether escalations lead to resolution, not just how many were sent.

</details>

<details>
<summary><strong>Q47 · Which metrics show whether the system works?</strong></summary>

Measure how many paid or trial students reach parent submission, first login and question completion. Track how long each step takes and where people stop.

Also track message failures, waiting time, daily study logs, missed sessions and resolved escalations. A delivered message does not prove that a student took action.

</details>

<details>
<summary><strong>Q48 · What did we leave out of the first version?</strong></summary>

Live payments, live message providers, a native app and a highly available deployment are not included. The current worker runs with the API.

Mocks and the Simulator let us demonstrate the flow now. A production rollout needs provider integrations, security review, backups, monitoring and load tests.

</details>

## Where to find the code

Use these links to go from a decision to the code that implements it.

| Topic           | File                                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payments        | [Payment pipeline](../apps/backend/src/services/payments/payment-pipeline.service.js)                                                                                           |
| Messages        | [Notification workflow](../apps/backend/src/services/notifications/workflow.service.js)                                                                                         |
| Reminders       | [Reminder scheduler](../apps/backend/src/jobs/engagement/reminder-scheduler.js)                                                                                                 |
| Questions       | [Question flow service](../apps/backend/src/services/questions/question-flow.service.js)                                                                                        |
| Login and links | [Parent onboarding](../apps/backend/src/controllers/onboarding/client-onboarding.controller.js) · [Client auth](../apps/backend/src/controllers/auth/client-auth.controller.js) |
| Startup         | [Backend entry point](../apps/backend/src/server.js) · [Compose](../compose.yaml)                                                                                               |

### Further reading

- [React Native platform specific code](https://reactnative.dev/docs/platform-specific-code)
- [MongoDB data modeling](https://www.mongodb.com/docs/manual/data-modeling/)
- [Node.js event loop guidance](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop)
- [RabbitMQ reliability](https://www.rabbitmq.com/docs/reliability)
