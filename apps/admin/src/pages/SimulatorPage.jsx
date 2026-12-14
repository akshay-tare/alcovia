/**
 * Simulator Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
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
  const pendingParentPagination = useTablePagination(simulator?.pendingParents || []);
  const pendingInstallPagination = useTablePagination(simulator?.pendingInstalls || []);
  const parentOutboxPagination = useTablePagination(simulator?.recentReminders || []);
  const installOutboxPagination = useTablePagination(simulator?.recentInstallReminders || []);
  return (
    <div className="card settings-card">
      <div className="card-head">
        <div>
          <h2>Workflow simulator</h2>
          <p>
            Fast-forward parent and app setup reminders and confirm quiet-hour scheduling without
            waiting.
          </p>
        </div>
        <span className="badge active-b">IST · Asia/Kolkata</span>
      </div>
      <div className="sim-clock">
        <CalendarClock size={24} />
        <div>
          <small>{simulator?.simulatedAt ? 'SIMULATED CURRENT TIME' : 'LIVE CURRENT TIME'}</small>
          <b>
            {simulator?.currentTime
              ? new Date(simulator.currentTime).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : 'Loading clock…'}
          </b>
        </div>
        <button
          className="filter"
          disabled={simulatorBusy}
          onClick={() => simulatorAction('start')}
        >
          <Play size={15} /> Set 7:45 PM
        </button>
        <button
          className="filter"
          disabled={simulatorBusy}
          onClick={() => simulatorAction('advance')}
        >
          <Play size={15} /> Advance 4 hours
        </button>
        <button
          className="filter"
          disabled={simulatorBusy}
          onClick={() => simulatorAction('reset')}
        >
          <Pause size={15} /> Reset clock
        </button>
      </div>
      <p className="muted">
        Parent reminders repeat every {simulator?.reminderIntervalHours || 4} hours, up to{' '}
        {simulator?.maxReminders || 3} times. Outside the allowed window, the next send waits until
        it opens.
      </p>
      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>Parents awaiting onboarding</h2>
            <p>Reminder count and next scheduled time.</p>
          </div>
          <span className="badge onboard">{simulator?.pendingParents?.length || 0} pending</span>
        </div>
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
      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>Students awaiting first app login</h2>
            <p>Stage 4 reminders continue until the first OTP login is verified.</p>
          </div>
          <span className="badge onboard">{simulator?.pendingInstalls?.length || 0} pending</span>
        </div>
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
      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>Parent reminder outbox</h2>
            <p>Queued and delivered reminder attempts.</p>
          </div>
          <span className="badge queued">{simulator?.queuedReminders || 0} queued</span>
        </div>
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
      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>App install reminder outbox</h2>
            <p>Stage 4 reminders sent to parents and students.</p>
          </div>
          <span className="badge queued">{simulator?.queuedInstallReminders || 0} queued</span>
        </div>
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
