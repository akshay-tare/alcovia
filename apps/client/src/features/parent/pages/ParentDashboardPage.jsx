/**
 * Parent Dashboard Page — parent application page.
 *
 * This view presents family information from the authenticated API session so parent data stays aligned with persisted records.
 */

import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  GraduationCap,
  House,
  LogOut,
  Mail,
  Phone,
  TrendingUp,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { apiRequest, istDayKey } from '../../../shared/services/api.js';

const parentTabs = [
  ['Parent home', 'Home', House],
  ['Parent students', 'Students', UsersRound],
  ['Parent schedule', 'Schedule', CalendarDays],
  ['Parent account', 'Profile', UserRound],
];

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const formatDate = (value, options = { dateStyle: 'medium' }) =>
  value
    ? new Date(value).toLocaleString('en-IN', { ...options, timeZone: 'Asia/Kolkata' })
    : 'Not scheduled';

const stageTone = (stage = '') => {
  if (stage === 'Active') return 'success';
  if (stage === 'Parent onboarding' || stage === 'Student details') return 'warning';
  if (stage === 'App install') return 'info';
  return 'neutral';
};

function StudentMobileEditor({ student, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const result = await apiRequest(
        `/api/parent/students/${encodeURIComponent(student._id)}/mobile`,
        {
          method: 'PATCH',
          body: JSON.stringify({ phone }),
        },
      );
      onUpdated(student._id, result.phone);
      setEditing(false);
      setMessage('Student mobile number saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="parent-mobile-editor">
      <div className="parent-mobile-heading">
        <span>
          <small>Student mobile</small>
          <b>{student.studentPhone || 'Not added yet'}</b>
        </span>
        {!editing && (
          <button
            className="parent-text-action"
            onClick={() => {
              setPhone((student.studentPhone || '').replace(/^\+91/, ''));
              setError('');
              setMessage('');
              setEditing(true);
            }}
          >
            {student.studentPhone ? 'Edit mobile' : 'Add mobile'}
          </button>
        )}
      </div>
      {editing && (
        <form onSubmit={save}>
          <label>
            Mobile number
            <div className="phone-input">
              <span>🇮🇳 +91</span>
              <input
                type="tel"
                inputMode="numeric"
                required
                pattern="[6-9][0-9]{9}"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter 10-digit number"
              />
            </div>
          </label>
          <small>Changing this number signs the student out on other devices.</small>
          <div className="parent-mobile-actions">
            <button
              type="button"
              className="parent-text-action"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button className="primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save number'}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

function StudentCard({ student, logs, onOpen }) {
  // Calculate recent activity per child so a sibling's study logs never appear on this card.
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 6);
  const weekMinutes = logs
    .filter((log) => String(log.studentId) === String(student._id))
    .filter((log) => new Date(log.createdAt) >= weekAgo)
    .reduce((total, log) => total + Number(log.minutes || 0), 0);

  return (
    <button className="parent-student-card" onClick={onOpen}>
      <span className="parent-student-avatar">{initials(student.name || 'Student')}</span>
      <span className="parent-student-main">
        <span className="parent-student-title">
          <b>{student.name || 'Student'}</b>
          <span className={`parent-status ${stageTone(student.stage)}`}>
            {student.stage || 'Setup pending'}
          </span>
        </span>
        <small>{student.grade || 'Grade not added'}</small>
        <span className="parent-student-metrics">
          {student.firstLoginAt
            ? 'App active'
            : student.appInstalledAt
              ? 'App installed'
              : 'App not set up'}
          <i />
          {weekMinutes
            ? `${(weekMinutes / 60).toFixed(1)} study hrs this week`
            : 'No study logs this week'}
        </span>
      </span>
      <ChevronRight className="parent-student-chevron" size={18} />
    </button>
  );
}

// Build the family workspace from the authenticated parent response, including all linked students.
export default function ParentDashboardPage({
  parentDashboard,
  onStudentMobileUpdated,
  selectedParentStudentId,
  openParentStudent,
  closeParentStudent,
  signOutParent,
  pick,
  view,
  busy,
}) {
  const parent = parentDashboard?.parent || {};
  const students = parentDashboard?.students || [];
  const logs = parentDashboard?.studyLogs || [];
  const sessions = parentDashboard?.sessions || [];
  const selectedStudent = students.find(
    (student) => String(student._id) === selectedParentStudentId,
  );
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const dayKey = istDayKey(date);
    const minutes = logs
      .filter((log) => istDayKey(log.createdAt) === dayKey)
      .reduce((total, log) => total + Number(log.minutes || 0), 0);
    return {
      dayKey,
      label: new Intl.DateTimeFormat('en-IN', {
        weekday: 'narrow',
        timeZone: 'Asia/Kolkata',
      }).format(date),
      minutes,
    };
  });
  const weekMinutes = days.reduce((total, day) => total + day.minutes, 0);
  const highestDay = Math.max(1, ...days.map((day) => day.minutes));
  const upcomingSessions = sessions.filter(
    (session) => session.status === 'scheduled' && new Date(session.startsAt) >= new Date(),
  );
  const missedSessions = sessions.filter((session) => session.status === 'missed');
  const titleByView = {
    'Parent home': 'Family overview',
    'Parent students': 'Your students',
    'Parent schedule': 'Schedule',
    'Parent account': 'Parent profile',
  };

  const pageHeader = (description) => (
    <div className="parent-page-heading">
      <span className="parent-eyebrow">PARENT SPACE</span>
      <h1>{titleByView[view]}</h1>
      <p>{description}</p>
    </div>
  );

  const studentList = (items) =>
    items.length ? (
      <div className="parent-student-list">
        {items.map((student) => (
          <StudentCard
            key={student._id}
            student={student}
            logs={logs}
            onOpen={() => openParentStudent(student._id)}
          />
        ))}
      </div>
    ) : (
      <div className="parent-empty-state">
        <GraduationCap size={22} />
        <b>No student profiles yet</b>
        <span>Student profiles connected to your account will appear here.</span>
      </div>
    );

  const sessionCard = (session) => (
    <article className="parent-session-card" key={session._id}>
      <span className="parent-session-icon">
        <CalendarDays size={19} />
      </span>
      <span className="parent-session-main">
        <b>{session.title || 'Mentor session'}</b>
        <small>{session.mentorName || 'Mentor to be confirmed'}</small>
        <small>
          {students.find((student) => String(student._id) === String(session.studentId))?.name ||
            'Student'}
        </small>
      </span>
      <span className="parent-session-time">
        <b>{formatDate(session.startsAt, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
        <small>{formatDate(session.startsAt, { hour: 'numeric', minute: '2-digit' })} IST</small>
      </span>
    </article>
  );

  let page;
  if (view === 'Parent students' && selectedParentStudentId) {
    const studentLogs = logs.filter((log) => String(log.studentId) === selectedParentStudentId);
    page = (
      <>
        <button className="parent-text-action" onClick={closeParentStudent}>
          ← Back to students
        </button>
        {selectedStudent ? (
          <>
            <div className="parent-page-heading">
              <span className="parent-eyebrow">STUDENT PROFILE</span>
              <h1>{selectedStudent.name}</h1>
              <p>
                {selectedStudent.grade || 'Grade not added'} · {selectedStudent.stage}
              </p>
            </div>
            <section className="parent-info-card">
              <div>
                <GraduationCap size={18} />
                <span>
                  <small>App status</small>
                  <b>{selectedStudent.firstLoginAt ? 'Active' : 'Not set up'}</b>
                </span>
              </div>
              <div>
                <UsersRound size={18} />
                <span>
                  <small>Interests</small>
                  <b>{selectedStudent.interests?.join(', ') || 'Not added yet'}</b>
                </span>
              </div>
            </section>
            <StudentMobileEditor
              key={selectedStudent._id}
              student={selectedStudent}
              onUpdated={onStudentMobileUpdated}
            />
            <div className="parent-section-heading">
              <div>
                <b>Recent study activity</b>
                <small>Latest saved logs</small>
              </div>
            </div>
            {studentLogs.length ? (
              studentLogs.map((log) => (
                <article className="parent-session-card" key={log._id}>
                  <span className="parent-session-main">
                    <b>{log.subject}</b>
                    <small>{log.activity || log.description || 'Study log'}</small>
                  </span>
                  <span className="parent-session-time">
                    <b>{log.minutes} min</b>
                    <small>{formatDate(log.createdAt, { day: 'numeric', month: 'short' })}</small>
                  </span>
                </article>
              ))
            ) : (
              <div className="parent-empty-state">
                <span>No study logs yet.</span>
              </div>
            )}
          </>
        ) : (
          <div className="parent-empty-state">
            <b>Student profile unavailable</b>
            <span>This student is not linked to your account.</span>
          </div>
        )}
      </>
    );
  } else if (view === 'Parent students') {
    page = (
      <>
        {pageHeader('A clear view of each student’s setup and learning activity.')}
        <div className="parent-section-heading">
          <div>
            <b>Family accounts</b>
            <small>
              {students.length} linked {students.length === 1 ? 'student' : 'students'}
            </small>
          </div>
        </div>
        {studentList(students)}
      </>
    );
  } else if (view === 'Parent schedule') {
    page = (
      <>
        {pageHeader('Upcoming mentor and class sessions for your family.')}
        {missedSessions.length > 0 && (
          <section className="parent-notice-card">
            <Clock3 size={18} />
            <span>
              <b>
                {missedSessions.length} missed{' '}
                {missedSessions.length === 1 ? 'session' : 'sessions'}
              </b>
              <small>Your Alcovia team has been notified.</small>
            </span>
          </section>
        )}
        <div className="parent-section-heading">
          <div>
            <b>Upcoming sessions</b>
            <small>Times shown in IST</small>
          </div>
        </div>
        {upcomingSessions.length ? (
          <div className="parent-session-list">{upcomingSessions.map(sessionCard)}</div>
        ) : (
          <div className="parent-empty-state">
            <CalendarDays size={22} />
            <b>No upcoming sessions</b>
            <span>Scheduled mentor and class sessions will appear here.</span>
          </div>
        )}
      </>
    );
  } else if (view === 'Parent account') {
    page = (
      <>
        {pageHeader('Manage your contact details and family account.')}
        <section className="parent-profile-card">
          <span className="parent-profile-avatar">{initials(parent.name || 'Parent')}</span>
          <span>
            <b>{parent.name || 'Parent account'}</b>
            <small>Family administrator</small>
          </span>
        </section>
        <section className="parent-info-card">
          <div>
            <Mail size={18} />
            <span>
              <small>Email</small>
              <b>{parent.email || 'No email on file'}</b>
            </span>
          </div>
          <div>
            <Phone size={18} />
            <span>
              <small>Mobile</small>
              <b>{parent.phone || 'No mobile on file'}</b>
            </span>
          </div>
          <div>
            <UsersRound size={18} />
            <span>
              <small>Linked students</small>
              <b>
                {students.length} {students.length === 1 ? 'student' : 'students'}
              </b>
            </span>
          </div>
        </section>
        <button className="parent-signout-button" onClick={signOutParent} disabled={busy}>
          <LogOut size={17} /> Sign out
        </button>
      </>
    );
  } else {
    const today = istDayKey(new Date());
    const todayMinutes = logs
      .filter((log) => istDayKey(log.createdAt) === today)
      .reduce((total, log) => total + Number(log.minutes || 0), 0);
    const weeklyActiveDays = days.filter((day) => day.minutes > 0).length;

    page = (
      <>
        <section className="parent-welcome">
          <div>
            <span className="parent-eyebrow">YOUR FAMILY</span>
            <h1>Welcome, {parent.name?.split(' ')[0] || 'Parent'}</h1>
            <p>Here’s how your family is progressing.</p>
          </div>
          <span className="parent-welcome-mark">
            <UsersRound size={22} />
          </span>
        </section>

        <section className="parent-metric-grid">
          <article className="parent-metric-card">
            <span className="metric-symbol purple">
              <GraduationCap size={18} />
            </span>
            <small>Students</small>
            <b>{students.length}</b>
          </article>
          <article className="parent-metric-card">
            <span className="metric-symbol teal">
              <BookOpen size={18} />
            </span>
            <small>Study this week</small>
            <b>
              {(weekMinutes / 60).toFixed(1)}
              <em> hrs</em>
            </b>
          </article>
        </section>

        <section className="parent-panel">
          <div className="parent-panel-heading">
            <div>
              <h2>Students</h2>
              <small>Family learning accounts</small>
            </div>
            <button className="parent-text-action" onClick={() => pick('Parent students')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {parentDashboard ? (
            studentList(students.slice(0, 2))
          ) : (
            <p className="parent-muted">Loading family details…</p>
          )}
        </section>

        <section className="parent-panel parent-activity-panel">
          <div className="parent-panel-heading">
            <div>
              <h2>Learning activity</h2>
              <small>Study time · last 7 days</small>
            </div>
            <span className="parent-week-total">
              <TrendingUp size={15} />
              {(weekMinutes / 60).toFixed(1)} hrs
            </span>
          </div>
          <div className="parent-week-chart" aria-label="Study minutes during the last seven days">
            {days.map((day) => (
              <div className="parent-week-day" key={day.dayKey} title={`${day.minutes} minutes`}>
                <span className="parent-week-bar-track">
                  <i
                    style={{
                      height: `${day.minutes ? Math.max(10, (day.minutes / highestDay) * 100) : 0}%`,
                    }}
                  />
                </span>
                <small>{day.label}</small>
              </div>
            ))}
          </div>
          <div className="parent-activity-summary">
            <span>
              <b>{todayMinutes ? `${todayMinutes} min` : 'No logs'}</b>
              <small>Today</small>
            </span>
            <span>
              <b>{weeklyActiveDays} of 7 days</b>
              <small>Active this week</small>
            </span>
            <button
              className="parent-icon-action"
              aria-label="View student activity"
              onClick={() => pick('Parent students')}
            >
              <ArrowUpRight size={17} />
            </button>
          </div>
        </section>

        <section className="parent-panel">
          <div className="parent-panel-heading">
            <div>
              <h2>Next session</h2>
              <small>Family schedule</small>
            </div>
            <button className="parent-text-action" onClick={() => pick('Parent schedule')}>
              Schedule <ArrowRight size={15} />
            </button>
          </div>
          {upcomingSessions.length ? (
            <div className="parent-session-list">{sessionCard(upcomingSessions[0])}</div>
          ) : (
            <div className="parent-inline-empty">
              <CheckCircle2 size={18} />
              <span>No upcoming sessions are scheduled.</span>
            </div>
          )}
        </section>
      </>
    );
  }

  return (
    <main className="parent-app-page">
      {page}
      <nav className="parent-bottom-nav" aria-label="Parent app navigation">
        {parentTabs.map(([target, label, Icon]) => (
          <button
            key={target}
            className={view === target ? 'selected' : ''}
            onClick={() => pick(target)}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}
