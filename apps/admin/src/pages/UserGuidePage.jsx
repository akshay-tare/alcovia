/**
 * User Guide Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  ClipboardList,
  FileText,
  GraduationCap,
  Search,
  Settings2,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';

const guideSections = [
  {
    id: 'getting-started',
    title: 'Getting started',
    icon: BookOpen,
    intro:
      'Use the Admin workspace to manage onboarding, families, staff, communications and engagement.',
    steps: [
      'Sign in from the Admin login screen. Admins use the configured username and password; CROs sign in with their registered email and a one time code delivered to the mock email inbox.',
      'Use the left navigation to open a workspace. The header bell opens staff notifications, and Sign out ends the current session.',
      'Changes to records, templates, questions and settings are saved through the backend to MongoDB.',
    ],
    note: 'Keep secure onboarding links private. They are tied to a recipient and expire.',
  },
  {
    id: 'roles',
    title: 'Roles and access',
    icon: ShieldCheck,
    intro: 'Admin and CRO accounts have different permissions and data scopes.',
    steps: [
      'Admins can access all Admin modules, manage CRO accounts and assignments, configure services and automation, and review all families.',
      'CROs can access Overview, Students, Parents, Needs attention and Engagement. Their lists and records are limited to families and students assigned to them.',
      'If a CRO is signed out after refreshing the page, sign in again using the registered email and a new code.',
      'CRO staff notifications are available from the bell. Opening a notification marks it as read; updates appear automatically while the workspace is open.',
    ],
  },
  {
    id: 'overview',
    title: 'Overview',
    icon: Activity,
    intro: 'Start here for a current summary of onboarding and follow-up work.',
    steps: [
      'Admins see organization-wide pipeline and activity summaries. CROs see their assigned students and stage totals.',
      'Use the overview to spot workload changes and items needing follow-up, then open the relevant Students, Parents, Engagement or Needs attention workspace for details.',
      'Overview data refreshes periodically while the page is open.',
    ],
  },
  {
    id: 'students-parents',
    title: 'Students and parents',
    icon: UsersRound,
    intro: 'The directories connect each student to their parent or guardian and assigned CRO.',
    steps: [
      'Search the Students directory by name and use a student row to open its detail view. The detail view includes the current onboarding stage and available contact or follow-up actions.',
      'Use Onboarding to review students who have opened the published question journey. Select a row to see each saved response, answer, and completion status.',
      'Use Parents to search by parent name, email or mobile and review linked students and their stages.',
      'Admins can create a trial from Overview or Students to create a parent/student record and start the onboarding process. Successful payments also create or update the family record and assign a CRO.',
      'If a parent requests a new link after an onboarding link expires, review the request in Needs attention and send a fresh link.',
    ],
    note: 'The parent receives a secure onboarding link. After the forms are submitted, the student receives an app-access link if a mobile number was provided. Keep both links private and share them only with their intended recipients.',
  },
  {
    id: 'cros',
    title: 'CRO management',
    icon: GraduationCap,
    intro: 'Admins use CRO Management to invite and maintain the customer relations team.',
    steps: [
      'Select Add CRO and provide a name, work email, Indian mobile number and student capacity. Choose whether auto-assignment is enabled.',
      'Use search, status and availability filters to find a CRO. The row menu provides account actions; use the auto-assign control to enable or disable automatic allocation.',
      'Open a CRO profile to review assigned students, escalations and activity. Use Reassign students to move selected records to another CRO.',
      'Auto-assignment selects an eligible CRO for a successful payment; the linked parent and student share that assignment.',
    ],
  },
  {
    id: 'attention',
    title: 'Needs attention',
    icon: Bell,
    intro: 'This workspace collects onboarding link requests and records that need human review.',
    steps: [
      'Parent link requests appear when a parent needs a fresh secure onboarding link. Check the family details and select Send link to issue it.',
      'Review contact issues and student contact review items, then resolve them after the information is corrected.',
      'Failed sends and stalled onboarding appear here when the backend raises an attention item. Open the relevant family or notification to continue follow-up.',
    ],
  },
  {
    id: 'engagement',
    title: 'Engagement and sessions',
    icon: Activity,
    intro: 'Engagement helps the team respond to missed study logs and manage scheduled sessions.',
    steps: [
      'Review the watchlist for students with missed study days, their latest study log, assigned CRO and automation state.',
      'Pause or resume engagement automation for an individual student when a manual follow-up is needed.',
      'Admins can schedule a class or mentor session, then mark it complete or resolve a missed session. The system queues reminders for the student, parent and assigned CRO.',
      'CROs see engagement data for their assigned students and can follow up within their scope.',
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications and delivery',
    icon: Bell,
    intro: 'The Notifications page shows delivery status and lets admins retry failed messages.',
    steps: [
      'Filter or review queued, sent and failed notifications, including recipient, channel and delivery details.',
      'Select Retry on a failed notification, or retry eligible failed notifications in bulk. The backend applies its normal queue and duplicate-delivery safeguards.',
      'Use the separate Mocks app to inspect email, SMS and WhatsApp inboxes and verify recipient-facing messages and links.',
      'OTP codes are generated by the backend and appear in the mock delivery inbox for the selected recipient.',
    ],
    note: 'Initial onboarding links and OTP messages are sent immediately. Follow-up reminders observe the configured quiet-hours window.',
  },
  {
    id: 'automation',
    title: 'Automation and service controls',
    icon: Settings2,
    intro:
      'Admins configure reminder timing and control whether each mock delivery channel can send.',
    steps: [
      'Set the allowed notification window in India Standard Time, the parent reminder interval and maximum reminder count.',
      'Configure the daily student study nudge, parent follow-up delay, inactivity escalation threshold, mentor session reminder and escalation text.',
      'Pause Email, SMS or WhatsApp to hold that channel’s queue. Resume the service to allow queued messages to continue.',
      'Select Save changes to persist automation settings. Check the save status message before leaving the page.',
    ],
    note: 'Quiet hours affect follow-up reminders. Initial onboarding notifications and OTPs are exempt so recipients can begin verification.',
  },
  {
    id: 'questions',
    title: 'Question flow editor',
    icon: ClipboardList,
    intro: 'Questions controls the branching flow shown during student onboarding.',
    steps: [
      'Add or edit question nodes on the canvas. Connect answers to their next question or completion node to define the branch.',
      'Configure answer type, choices, required status and validation in the question editor. Use the preview to inspect the student experience.',
      'Save a draft while editing, then publish when the flow is ready. Published changes affect future onboarding sessions.',
    ],
  },
  {
    id: 'templates',
    title: 'Message templates',
    icon: FileText,
    intro: 'Templates define the message content used by automated notifications.',
    steps: [
      'Choose a template and a channel to edit its email, SMS or WhatsApp content.',
      'Edit the message and available placeholders, preview it with sample values, and save the template.',
      'Keep messages clear about the recipient, action and secure link purpose. Make sure every channel version fits its format.',
    ],
  },
  {
    id: 'simulator',
    title: 'Simulator and troubleshooting',
    icon: Settings2,
    intro:
      'Simulator is an Admin-only workspace for exercising time-based workflows without waiting for real time to pass.',
    steps: [
      'Inspect the clock and queued workflows. Select a future date and time in IST, use a quick advance, or reset the clock to live time.',
      'Moving time forward may deliver mock notifications. Resetting the clock does not undo messages already delivered.',
      'Use the simulator with the Mocks app to check reminder scheduling, quiet-hours deferral, service pauses and message delivery.',
      'If a message is missing, check its recipient account and channel in Mocks, verify that the service is running, and inspect the notification status in Admin.',
      'If a reminder has not sent, check the quiet-hours window, reminder limits, whether onboarding is already complete and whether the relevant automation is paused.',
    ],
  },
  {
    id: 'data-safety',
    title: 'Data and sample records',
    icon: ShieldCheck,
    intro: 'Required application configuration and optional demo records are managed separately.',
    steps: [
      'Required templates, question flow and automation configuration are system data. They are not removed when sample data is cleared.',
      'Sample parents, students, CROs, payments and notifications are seeded by default. Disable sample seeding before removal if the records should stay removed. Cleanup also deletes workflow records associated with sample students.',
      'For deployment, configure credentials and environment values in the hosting platform. Avoid placing production secrets in source control or this guide.',
    ],
  },
];

export default function UserGuidePage() {
  const [query, setQuery] = useState('');
  const [activeSection, setActiveSection] = useState(guideSections[0].id);
  const filteredSections = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return guideSections;
    return guideSections.filter((section) =>
      [section.title, section.intro, section.note, ...section.steps]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    );
  }, [query]);

  const scrollToSection = (id) => {
    setActiveSection(id);
    document.getElementById(`guide-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (
      filteredSections.length &&
      !filteredSections.some((section) => section.id === activeSection)
    ) {
      setActiveSection(filteredSections[0].id);
    }
  }, [activeSection, filteredSections]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiveSection(visible.target.dataset.guideSection);
      },
      { rootMargin: '-110px 0px -68% 0px', threshold: 0 },
    );
    filteredSections.forEach((section) => {
      const node = document.getElementById(`guide-${section.id}`);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [filteredSections]);

  return (
    <main className="admin-user-guide">
      <section className="guide-hero card">
        <div className="guide-intro-copy">
          <span className="guide-eyebrow">ADMIN HELP CENTER</span>
          <h2>Alcovia Admin user guide</h2>
          <p>
            Practical instructions for managing families, onboarding, CRO workflows, notifications
            and engagement.
          </p>
        </div>
        <div className="guide-hero-actions">
          <span className="guide-topic-count">{guideSections.length} topics</span>
          <button className="filter guide-print" type="button" onClick={() => window.print()}>
            <FileText size={15} aria-hidden="true" /> Print guide
          </button>
        </div>
      </section>

      <div className="guide-layout">
        <aside className="guide-sidebar">
          <label className="guide-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search topics"
              aria-label="Search the user guide"
            />
          </label>
          <div className="guide-nav-heading">
            <span>IN THIS GUIDE</span>
            <small>{filteredSections.length}</small>
          </div>
          <nav className="guide-navigation" aria-label="Guide topics">
            {filteredSections.map((section, index) => {
              const Icon = section.icon;
              return (
                <button
                  key={section.id}
                  type="button"
                  className={activeSection === section.id ? 'active' : ''}
                  aria-current={activeSection === section.id ? 'location' : undefined}
                  onClick={() => scrollToSection(section.id)}
                >
                  <span className="guide-nav-index">{String(index + 1).padStart(2, '0')}</span>
                  <Icon size={16} aria-hidden="true" />
                  <span>{section.title}</span>
                </button>
              );
            })}
          </nav>
          {!filteredSections.length && (
            <p className="guide-nav-empty">No topics match this search.</p>
          )}
        </aside>

        <div className="guide-content">
          {filteredSections.map((section, index) => {
            const Icon = section.icon;
            return (
              <article
                className="guide-section card"
                id={`guide-${section.id}`}
                data-guide-section={section.id}
                key={section.id}
              >
                <div className="guide-section-heading">
                  <span className="guide-section-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <span className="guide-section-index">
                      TOPIC {String(index + 1).padStart(2, '0')}
                    </span>
                    <h2>{section.title}</h2>
                  </div>
                </div>
                <p className="guide-section-intro">{section.intro}</p>
                <ol>
                  {section.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {section.note && (
                  <aside className="guide-note">
                    <strong>Good to know</strong>
                    <span>{section.note}</span>
                  </aside>
                )}
              </article>
            );
          })}
          {!filteredSections.length && (
            <div className="guide-no-results card" role="status">
              <Search size={20} />
              <div>
                <b>No matching guide sections</b>
                <p>Try a broader search such as “student”, “notification” or “settings”.</p>
              </div>
            </div>
          )}
        </div>
      </div>
      <footer className="guide-footer">
        Alcovia Admin · User guide · Use the live workspace labels as the source of truth when
        features evolve.
      </footer>
    </main>
  );
}
