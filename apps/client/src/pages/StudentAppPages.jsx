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
import Brand from '../components/Brand.jsx';
import { istDayKey } from '../services/api.js';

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
              <b>12.5 hrs</b>
              <span className="positive">+2.5h this week</span>
            </div>
            <div className="week-bars">
              {[
                ['M', 40],
                ['T', 72],
                ['W', 52],
                ['T', 90],
                ['F', 63],
                ['S', 30],
                ['S', 12],
              ].map(([d, n], i) => (
                <div key={i}>
                  <i
                    style={{
                      height: n + '%',
                    }}
                  />
                  <small>{d}</small>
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
              <b>5 days</b>
              <span>You’ve shown up five days in a row. Keep going!</span>
            </div>
          </>,
        )}
        {card(
          <>
            <h2>Subject mix</h2>
            {[
              ['Business', 68],
              ['Coding', 46],
              ['Wellbeing', 32],
            ].map(([x, n]) => (
              <div className="subject-progress" key={x}>
                <span>{x}</span>
                <b>{n}%</b>
                <i>
                  <em
                    style={{
                      width: n + '%',
                    }}
                  />
                </i>
              </div>
            ))}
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
            <div className="profile-avatar">AS</div>
            <div>
              <b>Aarav Sharma</b>
              <span>Student · Grade 9</span>
              <small>Parent: Meera Sharma</small>
            </div>
          </div>,
        )}
        {[
          ['Personal details', 'Name, grade and school'],
          ['Interests & goals', 'Your learning preferences'],
          ['Parent access', 'Meera Sharma · parent account'],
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
        <button className="outline wide" onClick={() => pick('Student sign in')}>
          <LogOut size={16} /> Sign out
        </button>
      </>
    );
  return null;
}
