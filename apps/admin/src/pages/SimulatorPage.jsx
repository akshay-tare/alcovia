/**
 * Simulator Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
import {
  House,
  UsersRound,
  UserRound,
  ChartNoAxesColumnIncreasing,
  TriangleAlert,
  Bell,
  Settings,
  HelpCircle,
  Layers,
  PlaySquare,
  Plus,
  Search,
  MoreHorizontal,
  ArrowUpRight,
  Mail,
  MessageCircle,
  Smartphone,
  Pause,
  Play,
  SlidersHorizontal,
  CalendarClock,
  RefreshCw,
  X,
} from 'lucide-react';

export default function SimulatorPage(props) {
  const {
    staff,
    onLogout,
    page,
    setPage,
    services,
    setServices,
    modal,
    setModal,
    croModal,
    setCroModal,
    croSelected,
    setCroSelected,
    q,
    setQ,
    selected,
    setSelected,
    records,
    setRecords,
    notifications,
    setNotifications,
    parents,
    setParents,
    croOverview,
    setCroOverview,
    automation,
    setAutomation,
    settingsSaving,
    setSettingsSaving,
    settingsMessage,
    setSettingsMessage,
    simulator,
    setSimulator,
    simulatorBusy,
    setSimulatorBusy,
    trialSubmitting,
    setTrialSubmitting,
    trialRequestRef,
    trialSubmittingRef,
    visible,
    visibleMenu,
    openTrial,
    closeTrial,
    simulatorAction,
    saveAutomation,
    toggle,
    createTrial,
  } = props;
  const [tableQueries, setTableQueries] = React.useState({});
  const [customTime, setCustomTime] = React.useState(null);
  // The picker uses wall time in India regardless of the browser's timezone.
  const nextMinute = Math.floor(Math.max(Date.now(), Date.parse(simulator?.currentTime) || 0) / 60000) * 60000 + 60000;
  const minimumTime = new Date(nextMinute + 330 * 60000).toISOString().slice(0, 16);
  // Until edited, follow the next available IST minute instead of reopening
  // the native picker on a previously selected (possibly past) time.
  const selectedTime = customTime ?? minimumTime;
  const filterRows = (rows, key, fields) => (rows || []).filter((item) =>
    fields.some((field) => String(field.split('.').reduce((value, part) => value?.[part], item) || '')
      .toLowerCase().includes(String(tableQueries[key] || '').toLowerCase())),
  );
  const searchControl = (key, placeholder) => (
    <label className="search">
      <Search size={16} />
      <input
        placeholder={placeholder}
        value={tableQueries[key] || ''}
        onChange={(event) => setTableQueries((queries) => ({ ...queries, [key]: event.target.value }))}
      />
    </label>
  );
  const pendingParentRows = filterRows(simulator?.pendingParents, 'pendingParents', ['name', 'parentName', 'parentEmail', 'parentPhone']);
  const pendingInstallRows = filterRows(simulator?.pendingInstalls, 'pendingInstalls', ['name', 'parentName', 'parentEmail', 'parentPhone']);
  const parentOutboxRows = filterRows(simulator?.recentReminders, 'parentOutbox', ['recipient.name', 'recipient.address', 'channel', 'status', 'holdReason', 'skipReason']);
  const installOutboxRows = filterRows(simulator?.recentInstallReminders, 'installOutbox', ['recipient.name', 'recipient.address', 'channel', 'status', 'holdReason', 'skipReason']);
  const pendingParentPagination = useTablePagination(pendingParentRows, 10, tableQueries.pendingParents);
  const pendingInstallPagination = useTablePagination(pendingInstallRows, 10, tableQueries.pendingInstalls);
  const parentOutboxPagination = useTablePagination(parentOutboxRows, 10, tableQueries.parentOutbox);
  const installOutboxPagination = useTablePagination(installOutboxRows, 10, tableQueries.installOutbox);
  return (
    <div className="simulator-page">
      <div className="simulator-summary">
        <article>
          <span className="simulator-summary-icon parent"><UsersRound size={18} /></span>
          <div><b>{simulator?.pendingParents?.length || 0}</b><small>Parents awaiting onboarding</small></div>
        </article>
        <article>
          <span className="simulator-summary-icon install"><Smartphone size={18} /></span>
          <div><b>{simulator?.pendingInstalls?.length || 0}</b><small>Students awaiting first login</small></div>
        </article>
        <article>
          <span className="simulator-summary-icon queued"><Bell size={18} /></span>
          <div><b>{(simulator?.queuedReminders || 0) + (simulator?.queuedInstallReminders || 0)}</b><small>Reminders queued</small></div>
        </article>
        <article>
          <span className="simulator-summary-icon interval"><RefreshCw size={18} /></span>
          <div><b>{simulator?.reminderIntervalHours || 4}h</b><small>Reminder interval · max {simulator?.maxReminders || 3}</small></div>
        </article>
      </div>
      <section className="simulator-clock-card">
        <div className="simulator-clock-reading">
          <span className="simulator-clock-icon"><CalendarClock size={20} /></span>
          <div>
            <small>{simulator?.simulatedAt ? 'SIMULATED CURRENT TIME' : 'LIVE CURRENT TIME'}</small>
            <b>
              {simulator?.currentTime
                ? new Date(simulator.currentTime).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short',
                    hour: 'numeric', minute: '2-digit',
                  })
                : 'Loading clock…'}
            </b>
          </div>
          <span className="badge active-b">IST · Asia/Kolkata</span>
        </div>
        <div className="simulator-clock-actions" aria-label="Simulator clock controls">
          <button className="filter" disabled={simulatorBusy} onClick={() => simulatorAction('start')}>
            <Play size={14} /> Set next 7:45 PM
          </button>
          <button className="filter" disabled={simulatorBusy} onClick={() => simulatorAction('advance')}>
            <Play size={14} /> Advance 4 hours
          </button>
          <button className="filter" disabled={simulatorBusy} onClick={() => simulatorAction('reset')}>
            <Pause size={14} /> Reset clock
          </button>
        </div>
        <form className="simulator-custom-time" onSubmit={async (event) => {
          event.preventDefault();
          if (selectedTime >= minimumTime && await simulatorAction('set', { dateTime: selectedTime })) {
            setCustomTime(null);
          }
        }}>
          <label>
            Custom date and time (IST)
            <input type="datetime-local" required min={minimumTime} value={selectedTime}
              onChange={(event) => setCustomTime(event.target.value)} />
          </label>
          <button className="filter" disabled={simulatorBusy || !selectedTime || selectedTime < minimumTime} type="submit">
            <CalendarClock size={14} /> Set time
          </button>
        </form>
        <p>Moving the clock forward can trigger reminders and mock deliveries across the system. Messages outside the allowed timing window wait until it opens. Resetting the clock does not undo deliveries.</p>
      </section>
      <section className="card recent simulator-table-card">
        <TableSectionHeader title="Parents awaiting onboarding" description="Reminder count and next scheduled time."
          meta={<span className="badge onboard">{simulator?.pendingParents?.length || 0} pending</span>}
          search={searchControl('pendingParents', 'Search parent or student…')} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Parent</th>
                <th>Reminders sent</th>
                <th>Next reminder · IST</th>
              </tr>
            </thead>
            <tbody>
              {pendingParentPagination.rows.map((student) => (
                <tr key={student._id}>
                  <td>{student.name || 'Student'}</td>
                  <td>{student.parentName || 'Parent'}</td>
                  <td>
                    {student.reminderCount || 0} / {simulator?.maxReminders || 3}
                  </td>
                  <td>
                    {student.nextReminderAt
                      ? new Date(student.nextReminderAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {simulator && !simulator.pendingParents?.length && (
            <p className="muted">No parent onboarding is currently waiting for a response.</p>
          )}
        </div>
        <TablePagination pagination={pendingParentPagination} itemLabel="families" />
      </section>
      <section className="card recent simulator-table-card">
        <TableSectionHeader title="Students awaiting first app login" description="Stage 4 reminders continue until the first OTP login is verified."
          meta={<span className="badge onboard">{simulator?.pendingInstalls?.length || 0} pending</span>}
          search={searchControl('pendingInstalls', 'Search parent or student…')} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Parent</th>
                <th>App opened</th>
                <th>Reminders sent</th>
                <th>Next reminder -- IST</th>
              </tr>
            </thead>
            <tbody>
              {pendingInstallPagination.rows.map((student) => (
                <tr key={student._id}>
                  <td>{student.name || 'Student'}</td>
                  <td>{student.parentName || 'Parent'}</td>
                  <td>{student.appInstalledAt ? 'Yes' : 'No'}</td>
                  <td>
                    {student.appReminderCount || 0} / {simulator?.maxReminders || 3}
                  </td>
                  <td>
                    {student.nextReminderAt
                      ? new Date(student.nextReminderAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : '---'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {simulator && !simulator.pendingInstalls?.length && (
            <p className="muted">No students are waiting for their first login.</p>
          )}
        </div>
        <TablePagination pagination={pendingInstallPagination} itemLabel="students" />
      </section>
      <section className="card recent simulator-table-card">
        <TableSectionHeader title="Parent reminder outbox" description="Queued and delivered reminder attempts."
          meta={<span className="badge queued">{simulator?.queuedReminders || 0} queued</span>}
          search={searchControl('parentOutbox', 'Search recipient, channel or status…')} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Parent</th>
                <th>Channel</th>
                <th>Status</th>
                <th>Scheduled / sent</th>
                <th>Queue note</th>
              </tr>
            </thead>
            <tbody>
              {parentOutboxPagination.rows.map((item) => (
                <tr key={item._id}>
                  <td>{item.recipient?.name || 'Parent'}</td>
                  <td>{item.channel}</td>
                  <td>
                    <span className={'badge ' + String(item.status || 'queued').toLowerCase()}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    {item.deliveredAt || item.scheduledAt
                      ? new Date(item.deliveredAt || item.scheduledAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : '—'}
                  </td>
                  <td>{item.holdReason || item.skipReason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {simulator && !simulator.recentReminders?.length && (
            <p className="muted">No reminders have been scheduled yet.</p>
          )}
        </div>
        <TablePagination pagination={parentOutboxPagination} itemLabel="reminders" />
      </section>
      <section className="card recent simulator-table-card">
        <TableSectionHeader title="App install reminder outbox" description="Stage 4 reminders sent to parents and students."
          meta={<span className="badge queued">{simulator?.queuedInstallReminders || 0} queued</span>}
          search={searchControl('installOutbox', 'Search recipient, channel or status…')} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Recipient</th>
                <th>Channel</th>
                <th>Status</th>
                <th>Scheduled / sent</th>
                <th>Queue note</th>
              </tr>
            </thead>
            <tbody>
              {installOutboxPagination.rows.map((item) => (
                <tr key={item._id}>
                  <td>{item.recipient?.name || 'Family'}</td>
                  <td>{item.channel}</td>
                  <td>
                    <span className={'badge ' + String(item.status || 'queued').toLowerCase()}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    {item.deliveredAt || item.scheduledAt
                      ? new Date(item.deliveredAt || item.scheduledAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : '---'}
                  </td>
                  <td>{item.holdReason || item.skipReason || '---'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {simulator && !simulator.recentInstallReminders?.length && (
            <p className="muted">No app setup reminders have been scheduled yet.</p>
          )}
        </div>
        <TablePagination pagination={installOutboxPagination} itemLabel="reminders" />
      </section>
    </div>
  );
}
