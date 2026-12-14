/**
 * Student App Pages — student application page.
 *
 * This view presents student progress and actions from the authenticated API session so multiple clients see the same durable state.
 */

import React from 'react';
import {
  House,
  ChartNoAxesColumnIncreasing,
  UsersRound,
  UserRound,
  BookOpen,
  CalendarDays,
  CircleCheck,
  Plus,
  ArrowRight,
  Star,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LogOut,
  Smartphone,
  Mail,
  CheckCircle2,
  Flame,
  Target,
} from 'lucide-react';
import Brand from '../../../shared/components/Brand.jsx';
import { istDayKey } from '../../../shared/services/api.js';

export default function StudentAppPages(props) {
  const {
    busy,
    card,
    dashboard,
    error,
    heading,
    onboardingHeader,
    otp,
    parent,
    parentDashboard,
    parentOtp,
    parentPhone,
    persist,
    pick,
    questionAnswer,
    questionNode,
    requestNewLink,
    requestStudentOtp,
    resendParentOtp,
    saveStudentSetup,
    saveStudyLog,
    saved,
    signOutStudent,
    setOtp,
    setParentOtp,
    setQuestionAnswer,
    setSaved,
    stored,
    studentSessions,
    submitQuestionAnswer,
    verifyParentOtp,
    verifyStudentOtp,
    view,
  } = props;
  // Compute charts and streaks from saved logs, using IST day keys to match the backend schedule.
  const logs = dashboard?.logs || [];
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const dayKey = istDayKey(date);
    return {
      dayKey,
      label: new Intl.DateTimeFormat('en-IN', {
        weekday: 'narrow',
        timeZone: 'Asia/Kolkata',
      }).format(date),
      minutes: logs
        .filter((log) => istDayKey(log.createdAt) === dayKey)
        .reduce((total, log) => total + Number(log.minutes || 0), 0),
    };
  });
  const weekMinutes = week.reduce((total, day) => total + day.minutes, 0);
  // Avoid a zero-height graph when the student has not logged any study time this week.
  const weekMaximum = Math.max(1, ...week.map((day) => day.minutes));
  const loggedDays = new Set(logs.map((log) => istDayKey(log.createdAt)));
  const shiftDay = (dayKey, offset) => {
    const date = new Date(`${dayKey}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const todayKey = istDayKey(new Date());
  let streak = 0;
  let streakDay = loggedDays.has(todayKey)
    ? todayKey
    : loggedDays.has(shiftDay(todayKey, -1))
      ? shiftDay(todayKey, -1)
      : null;
  while (streakDay && loggedDays.has(streakDay)) {
    streak += 1;
    streakDay = shiftDay(streakDay, -1);
  }
  const subjectMinutes = logs.reduce((totals, log) => {
    totals[log.subject] = (totals[log.subject] || 0) + Number(log.minutes || 0);
    return totals;
  }, {});
  const totalSubjectMinutes = Object.values(subjectMinutes).reduce(
    (total, minutes) => total + minutes,
    0,
  );
  const student = dashboard?.student || {};
  const studentName = student.name || 'Student';
  const parentName = student.parentName || 'Parent';
  const initials = studentName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  if (view === 'Today')
    return (
      <>
        <div className="goal">
          <div className="gold-icon">
            <Target />
          </div>
          <div className="grow">
            <b>Study Goal</b>
            <span>
              {Math.min(
                3,
                (dashboard?.logs || [])
                  .filter((log) => istDayKey(log.createdAt) === istDayKey(new Date()))
                  .reduce((sum, log) => sum + Number(log.minutes || 0), 0) / 60,
              ).toFixed(1)}{' '}
              of 3 hours
            </span>
            <div className="progress">
              <i
                style={{
                  width: `${Math.min(100, ((dashboard?.logs || []).filter((log) => istDayKey(log.createdAt) === istDayKey(new Date())).reduce((sum, log) => sum + Number(log.minutes || 0), 0) / 180) * 100)}%`,
                }}
              />
            </div>
          </div>
          <strong>
            {Math.min(
              100,
              Math.round(
                ((dashboard?.logs || [])
                  .filter((log) => istDayKey(log.createdAt) === istDayKey(new Date()))
                  .reduce((sum, log) => sum + Number(log.minutes || 0), 0) /
                  180) *
                  100,
              ),
            )}
            %
          </strong>
        </div>
        {card(
          <>
            <div className="panel-head">
              <h2>Daily Log</h2>
              <button className="outline" onClick={() => pick('Study log')}>
                <Plus size={16} /> Add log
              </button>
            </div>
            {(dashboard?.logs || [])
              .filter((log) => istDayKey(log.createdAt) === istDayKey(new Date()))
              .slice(0, 4)
              .map((log) => (
                <div className="log" key={log._id}>
                  <span className="book">
                    <BookOpen />
                  </span>
                  <b>{log.subject}</b>
                  <span className="duration">
                    {Math.floor(log.minutes / 60) ? `${Math.floor(log.minutes / 60)} h ` : ''}
                    {log.minutes % 60 ? `${log.minutes % 60} m` : ''}
                  </span>
                  <span className="check">
                    <CircleCheck />
                  </span>
                </div>
              ))}
            {!(dashboard?.logs || []).some(
              (log) => istDayKey(log.createdAt) === istDayKey(new Date()),
            ) && <p className="muted">No study log has been added today.</p>}
          </>,
        )}
        {(() => {
          const upcoming = studentSessions.find((item) => item.status === 'scheduled');
          return card(
            <>
              <h2>
                <CalendarDays /> Mentor appointment
              </h2>
              {upcoming ? (
                <div className="mentor">
                  <div className="mentor-avatar">
                    {(upcoming.mentorName || 'M')
                      .split(' ')
                      .map((part) => part[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <b>
                      {upcoming.title} · {upcoming.mentorName}
                    </b>
                    <span>
                      {new Date(upcoming.startsAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      IST
                    </span>
                  </div>
                </div>
              ) : (
                <p className="muted">No upcoming mentor session is scheduled.</p>
              )}
            </>,
            'panel session',
          );
        })()}
        <section className="encourage">
          <span>☼</span>
          <div>
            <b>Keep it up!</b>
            <small>Your latest activity is saved to your learning record.</small>
          </div>
          <span>📚</span>
        </section>
      </>
    );
  if (view === 'Progress')
    return (
      <>
        {heading('Your progress')}
        <p className="greeting">Small steps add up. Here’s your learning week.</p>
        {card(
          <>
            <div className="metric-row">
              <b>{(weekMinutes / 60).toFixed(1)} hrs</b>
              <span className="positive">This week</span>
            </div>
            <div className="week-bars">
              {week.map((day) => (
                <div key={day.dayKey} title={`${day.minutes} minutes`}>
                  <i
                    style={{
                      height: weekMinutes
                        ? `${Math.max(5, (day.minutes / weekMaximum) * 100)}%`
                        : '0%',
                    }}
                  />
                  <small>{day.label}</small>
                </div>
              ))}
            </div>
          </>,
        )}
        {card(
          <>
            <h2>
              <Flame /> Current streak
            </h2>
            <div className="streak">
              <b>
                {streak} {streak === 1 ? 'day' : 'days'}
              </b>
              <span>
                {streak ? 'You’ve shown up. Keep going!' : 'Add a study log to start your streak.'}
              </span>
            </div>
          </>,
        )}
        {card(
          <>
            <h2>Subject mix</h2>
            {Object.entries(subjectMinutes).map(([subject, minutes]) => {
              const percentage = totalSubjectMinutes
                ? Math.round((minutes / totalSubjectMinutes) * 100)
                : 0;
              return (
                <div className="subject-progress" key={subject}>
                  <span>{subject}</span>
                  <b>{percentage}%</b>
                  <i>
                    <em
                      style={{
                        width: percentage + '%',
                      }}
                    />
                  </i>
                </div>
              );
            })}
            {!Object.keys(subjectMinutes).length && (
              <p className="muted">Your subject mix will appear as you add study logs.</p>
            )}
          </>,
        )}
      </>
    );
  if (view === 'Mentors')
    return (
      <>
        {heading('Your mentors')}
        <p className="greeting">People in your corner, ready to help you grow.</p>
        {studentSessions.map((session) =>
          card(
            <div className="mentor mentor-card">
              <div className="mentor-avatar">
                {(session.mentorName || 'M')
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div>
                <b>{session.mentorName}</b>
                <span>
                  {session.title} · {session.status}
                </span>
                <small>
                  <CalendarDays size={14} />
                  {new Date(session.startsAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  IST
                </small>
              </div>
            </div>,
            'panel',
            session._id,
          ),
        )}
        {!studentSessions.length &&
          card(
            <>
              <h2>No sessions yet</h2>
              <p className="muted">Your upcoming mentor and class sessions will appear here.</p>
            </>,
          )}
      </>
    );
  if (view === 'Account')
    return (
      <>
        {heading('Your account')}
        <p className="greeting">Your profile and family settings.</p>
        {card(
          <div className="profile-card">
            <div className="profile-avatar">{initials}</div>
            <div>
              <b>{studentName}</b>
              <span>Student{student.grade ? ` · ${student.grade}` : ''}</span>
              <small>Parent: {parentName}</small>
            </div>
          </div>,
        )}
        {[
          ['Personal details', `${studentName}${student.grade ? ` · ${student.grade}` : ''}`],
          ['Interests & goals', (student.interests || []).join(', ') || 'Not set yet'],
          ['Parent access', `${parentName} · parent account`],
          ['Help & support', 'We’re here if you need us'],
        ].map(([a, b]) =>
          card(
            <div className="setting-link" key={a} onClick={() => setSaved(!saved)}>
              <div>
                <b>{a}</b>
                <span>{b}</span>
              </div>
              <ChevronRight />
            </div>,
          ),
        )}
        <button className="outline wide" onClick={signOutStudent}>
          <LogOut size={16} /> Sign out
        </button>
      </>
    );
  return null;
}
