import React from 'react';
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

export default function NotificationsPage(props) {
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
  return (
    <div className="card recent">
      <div className="card-head">
        <div>
          <h2>Notification outbox</h2>
          <p>Delivery status across channels.</p>
        </div>
        <button className="filter">
          <RefreshCw size={15} /> Retry failed
        </button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Channel</th>
            <th>Notification</th>
            <th>Status</th>
            <th>Sent</th>
          </tr>
        </thead>
        <tbody>
          {notifications.map((n) => (
            <tr key={n._id}>
              <td>{n.recipient?.name || n.studentId || '—'}</td>
              <td>{n.channel}</td>
              <td>{n.template || n.action || 'Notification'}</td>
              <td>
                <span className={'badge ' + String(n.status || 'queued').toLowerCase()}>
                  {n.status}
                </span>
              </td>
              <td>
                {n.deliveredAt
                  ? new Date(n.deliveredAt).toLocaleString()
                  : n.scheduledAt
                    ? new Date(n.scheduledAt).toLocaleString()
                    : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
