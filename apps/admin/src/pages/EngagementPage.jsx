/**
 * Engagement Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import React from 'react';
import { CalendarClock, Plus, Search, Activity, Clock3, BookOpenCheck, TriangleAlert } from 'lucide-react';
import { MetricCards } from '../components/MetricCards.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
import { ToastContext } from '../components/ToastContext.jsx';
function AdminEngagementPage() {
  const showToast = React.useContext(ToastContext);
  // Admin sees the full student set; CRO engagement is rendered separately from scoped data.
  const [data, setData] = React.useState(null),
    [students, setStudents] = React.useState([]),
    [watchQuery, setWatchQuery] = React.useState(''),
    [watchCro, setWatchCro] = React.useState('All CROs'),
    [logQuery, setLogQuery] = React.useState(''),
    [form, setForm] = React.useState({
      studentId: '',
      title: 'Mentor session',
      mentorName: 'Priya Mehta',
      startsAt: '',
    }),
    [busy, setBusy] = React.useState(false),
    [note, setNote] = React.useState('');
  const watchCros = [...new Set((data?.atRisk || []).map((student) => student.cro || 'Unassigned'))].sort();
  const filteredAtRisk = (data?.atRisk || []).filter((student) =>
    (watchCro === 'All CROs' || (student.cro || 'Unassigned') === watchCro) &&
    [student.name, student.parentName, student.parentPhone, student.parentEmail, student.cro]
      .some((value) => String(value || '').toLowerCase().includes(watchQuery.toLowerCase())),
  );
  const filteredLogs = (data?.recentLogs || []).filter((log) =>
    [log.subject, log.activity, log.studentId, students.find((student) => student._id === log.studentId)?.name]
      .some((value) => String(value || '').toLowerCase().includes(logQuery.toLowerCase())),
  );
  const atRiskPagination = useTablePagination(filteredAtRisk, 10, `${watchQuery}|${watchCro}`);
  const logPagination = useTablePagination(filteredLogs, 10, logQuery);
  const refresh = React.useCallback(async () => {
    try {
      const [engagement, rosterResponse] = await Promise.all([
        staffFetch('/api/admin/engagement'),
        staffFetch('/api/admin/students'),
      ]);
      if (engagement.ok) setData(await engagement.json());
      if (rosterResponse.ok) {
        const rows = await rosterResponse.json();
        const active = rows.filter((student) => student.stage === 'Active');
        setStudents(active);
        setForm((current) => ({
          ...current,
          studentId: current.studentId || active[0]?._id || '',
        }));
      }
    } catch (error) {
      setNote(error.message);
    }
  }, []);
  React.useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [refresh]);
  const createSession = async (event) => {
    // Session creation also schedules reminders server-side, so refresh from persisted records.
    event.preventDefault();
    setBusy(true);
    setNote('');
    try {
      const response = await staffFetch('/api/admin/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not schedule the session.');
      setForm((current) => ({
        ...current,
        title: 'Mentor session',
        startsAt: '',
      }));
      setNote('Session scheduled. Reminders will follow the configured quiet hours.');
      await refresh();
      showToast('Session scheduled', 'Reminders will follow the configured quiet hours.');
    } catch (error) {
      setNote(error.message);
      showToast('Could not schedule session', error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const updateSession = async (session, status) => {
    // Resolving a missed session updates its lifecycle and clears the related escalation.
    setBusy(true);
    setNote('');
    try {
      const response = await staffFetch(`/api/admin/sessions/${encodeURIComponent(session._id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not update session.');
      await refresh();
      showToast('Session updated', `The session was marked ${status.toLowerCase()}.`);
    } catch (error) {
      setNote(error.message);
      showToast('Could not update session', error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const pauseAutomation = async (student) => {
    const paused = !student.engagementAutomationPaused;
    setBusy(true);
    try {
      const response = await staffFetch(
        `/api/admin/students/${encodeURIComponent(student._id)}/engagement`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paused,
          }),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not update student automation.');
      setNote(
        paused
          ? 'Automated engagement nudges paused for this student.'
          : 'Automated engagement nudges resumed.',
      );
      await refresh();
      showToast(paused ? 'Engagement paused' : 'Engagement resumed', paused
        ? `Automated engagement nudges are paused for ${student.name}.`
        : `Automated engagement nudges resumed for ${student.name}.`);
    } catch (error) {
      setNote(error.message);
      showToast('Could not update engagement', error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  if (!data) return <div className="card settings-card">Loading engagement monitoring…</div>;
  return (
    <div className="stage6-workspace">
      <MetricCards items={[
        { label: 'Weekly active', value: `${data.weeklyActivePct}%`, icon: Activity, tone: 'green' },
        { label: 'Avg. daily study', value: `${data.averageDailyHours}h`, icon: Clock3, tone: 'blue' },
        { label: 'Study logs · 7 days', value: data.loggedStudySessions, icon: BookOpenCheck, tone: 'gold' },
        { label: 'Need CRO review', value: data.atRisk.length, icon: TriangleAlert, tone: 'rose' },
      ]} />
      {note && <p className="stage6-note">{note}</p>}
      <section className="card recent">
        <TableSectionHeader
          title="Engagement watchlist"
          description="Students with missed study days or no study log in the last 7 days."
          meta={<span className={'badge ' + (filteredAtRisk.length ? 'attention' : 'active-b')}>{filteredAtRisk.length} to review</span>}
          search={<label className="search">
            <Search size={16} />
            <input placeholder="Search students or parents…" value={watchQuery} onChange={(event) => setWatchQuery(event.target.value)} />
          </label>}
          filters={<select aria-label="Filter watchlist by CRO" value={watchCro} onChange={(event) => setWatchCro(event.target.value)}>
            <option>All CROs</option>
            {watchCros.map((cro) => <option key={cro}>{cro}</option>)}
          </select>}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Last study log</th>
                <th>Missed days</th>
                <th>CRO</th>
                <th>Automation</th>
              </tr>
            </thead>
            <tbody>
              {atRiskPagination.rows.map((student, index) => (
                <tr key={student._id}>
                  <td>
                    <div className="student">
                      <div className={'person p' + (index % 5)}>
                        {(student.name || 'Student')
                          .split(' ')
                          .map((part) => part[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                      <div>
                        <b>{student.name || 'Student'}</b>
                        <small>
                          {student.parentName || 'Parent'} ·{' '}
                          {student.parentPhone || student.parentEmail || 'No parent contact'}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    {student.lastActivityAt
                      ? new Date(student.lastActivityAt).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : 'No logs yet'}
                  </td>
                  <td>
                    <span
                      className={
                        'badge ' +
                        (student.missedDays >= Number(data.settings.inactivityEscalationDays)
                          ? 'attention'
                          : 'onboard')
                      }
                    >
                      {student.missedDays || 0} / {data.settings.inactivityEscalationDays}
                    </span>
                  </td>
                  <td>{student.cro || 'Unassigned'}</td>
                  <td>
                    <button
                      className={
                        'stage6-pause ' + (student.engagementAutomationPaused ? 'paused' : '')
                      }
                      onClick={() => pauseAutomation(student)}
                      disabled={busy}
                    >
                      {student.engagementAutomationPaused ? 'Resume' : 'Pause'}
                    </button>
                    {student.engagementInactivityEscalatedAt && (
                      <small className="stage6-escalated">Escalated to CRO</small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.atRisk.length && (
            <p className="muted">No active students are currently at risk.</p>
          )}
        </div>
        <TablePagination pagination={atRiskPagination} itemLabel="students" />
      </section>
      <div className="workspace-grid stage6-lower">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Schedule a class or mentor session</h2>
              <p>
                The system reminds everyone before the session and alerts the CRO if it is missed.
              </p>
            </div>
          </div>
          <form className="stage6-session-form" onSubmit={createSession}>
            <label>
              Student
              <select
                required
                value={form.studentId}
                onChange={(event) =>
                  setForm({
                    ...form,
                    studentId: event.target.value,
                  })
                }
              >
                {students.map((student) => (
                  <option key={student._id} value={student._id}>
                    {student.name} · {student.parentName || 'Parent'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Session title
              <input
                required
                maxLength="120"
                value={form.title}
                onChange={(event) =>
                  setForm({
                    ...form,
                    title: event.target.value,
                  })
                }
                placeholder="Mentor session or class"
              />
            </label>
            <label>
              Mentor / class lead
              <input
                required
                maxLength="100"
                value={form.mentorName}
                onChange={(event) =>
                  setForm({
                    ...form,
                    mentorName: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Starts at (IST)
              <input
                required
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) =>
                  setForm({
                    ...form,
                    startsAt: event.target.value,
                  })
                }
              />
            </label>
            <button className="grant" disabled={busy || !students.length}>
              <Plus size={16} /> Schedule session
            </button>
          </form>
        </section>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Upcoming and missed sessions</h2>
              <p>Session reminders are queued automatically; missed sessions raise CRO alerts.</p>
            </div>
          </div>
          <div className="stage6-session-list">
            {data.sessions.map((session) => (
              <div className="stage6-session-row" key={session._id}>
                <div className="stage6-session-icon">
                  <CalendarClock size={19} />
                </div>
                <div className="stage6-session-copy">
                  <b>{session.title}</b>
                  <small>
                    {session.studentName} · {session.mentorName}
                  </small>
                  <small>
                    {new Date(session.startsAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    IST
                  </small>
                </div>
                <span
                  className={'badge ' + (session.status === 'missed' ? 'attention' : 'onboard')}
                >
                  {session.status}
                </span>
                {session.status === 'scheduled' ? (
                  <button
                    className="stage6-session-action"
                    disabled={busy}
                    onClick={() => updateSession(session, 'completed')}
                  >
                    Mark complete
                  </button>
                ) : (
                  <button
                    className="stage6-session-action"
                    disabled={busy}
                    onClick={() => updateSession(session, 'completed')}
                  >
                    Resolve
                  </button>
                )}
              </div>
            ))}
            {!data.sessions.length && <p className="muted">No upcoming or missed sessions.</p>}
          </div>
        </section>
      </div>
      <section className="card recent">
        <TableSectionHeader
          title="Recent study logs"
          description="Student activity recorded during the last 7 days."
          meta={<span className="badge onboard">{filteredLogs.length} logs</span>}
          search={<label className="search">
            <Search size={16} />
            <input placeholder="Search student or study activity…" value={logQuery} onChange={(event) => setLogQuery(event.target.value)} />
          </label>}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Subject</th>
                <th>Activity</th>
                <th>Duration</th>
                <th>Logged</th>
              </tr>
            </thead>
            <tbody>
              {logPagination.rows.map((log) => (
                <tr key={log._id}>
                  <td>
                    {students.find((student) => student._id === log.studentId)?.name ||
                      log.studentId}
                  </td>
                  <td>{log.subject}</td>
                  <td>{log.activity}</td>
                  <td>{log.minutes} min</td>
                  <td>
                    {new Date(log.createdAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.recentLogs.length && (
            <p className="muted">New study logs appear here as students submit them.</p>
          )}
        </div>
        <TablePagination pagination={logPagination} itemLabel="study logs" />
      </section>
    </div>
  );
}
function CroEngagementPage() {
  const [data, setData] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    staffFetch('/api/cro/engagement')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setData(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!data) return <div className="card settings-card">Loading your engagement data…</div>;
  return (
    <>
      <MetricCards items={[
        { label: 'Active this week', value: `${data.weeklyActivePct}%`, icon: Activity, tone: 'green' },
        { label: 'Avg. daily study', value: `${data.averageDailyHours}h`, icon: Clock3, tone: 'blue' },
        { label: '45+ min study session', value: `${data.longSessionPct}%`, icon: BookOpenCheck, tone: 'gold' },
        { label: 'Need check-in', value: data.atRisk.length, icon: TriangleAlert, tone: 'rose' },
      ]} />
      <div className="workspace-grid">
        <section className="card">
          <h2>Your portfolio engagement</h2>
          <p className="muted">
            Calculated from study logs in the last 7 days · {data.total} assigned students
          </p>
          <div className="engagement-bars">
            {[
              ['Students active this week', data.weeklyActivePct],
              ['45+ minute study session', data.longSessionPct],
              [
                'Students needing a check-in',
                data.total ? Math.round((data.atRisk.length * 100) / data.total) : 0,
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <div>
                  <b>{label}</b>
                  <span>{value}%</span>
                </div>
                <i>
                  <b
                    style={{
                      width: value + '%',
                    }}
                  />
                </i>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <h2>Students to check in on</h2>
          <p className="muted">No study activity recorded in the last 7 days.</p>
          {data.atRisk.slice(0, 8).map((student, i) => (
            <div className="attention-line" key={student._id}>
              <div className={'person p' + (i % 5)}>
                {(student.name || 'Student')
                  .split(' ')
                  .map((x) => x[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div>
                <b>{student.name || 'Student'}</b>
                <small>
                  {student.parentName || 'Parent'} ·{' '}
                  {student.lastActivityAt
                    ? 'Last active ' + new Date(student.lastActivityAt).toLocaleDateString('en-IN')
                    : 'No activity yet'}
                </small>
              </div>
            </div>
          ))}
          {!data.atRisk.length && (
            <p className="muted">All assigned students have logged activity this week.</p>
          )}
        </section>
      </div>
    </>
  );
}
export function EngagementPage({ isCro = false }) {
  return isCro ? <CroEngagementPage /> : <AdminEngagementPage />;
}
