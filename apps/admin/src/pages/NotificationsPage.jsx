/**
 * Notifications Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { staffFetch } from '../auth.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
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
  CircleCheck,
  Clock3,
  Send,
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
  const [retrying, setRetrying] = React.useState('');
  const [retryNotice, setRetryNotice] = React.useState('');
  const pagination = useTablePagination(notifications);
  const deliveryCounts = notifications.reduce((counts, notification) => {
    const status = String(notification.status || 'queued').toLowerCase();
    if (['delivered', 'sent', 'success'].includes(status)) counts.delivered += 1;
    else if (['failed', 'error', 'bounced'].includes(status)) counts.failed += 1;
    else counts.queued += 1;
    return counts;
  }, { delivered: 0, failed: 0, queued: 0 });
  const refreshNotifications = async () => {
    // Retry actions can change delivery state, so reload the persisted outbox after each attempt.
    const response = await staffFetch('/api/admin/notifications');
    if (response.ok) setNotifications(await response.json());
  };
  const retry = async (id) => {
    // An ID retries one message; no ID retries every eligible failed message.
    setRetrying(id || 'all');
    setRetryNotice('');
    try {
      const response = await staffFetch(
        id
          ? `/api/admin/notifications/${encodeURIComponent(id)}/retry`
          : '/api/admin/notifications/retry-failed',
        { method: 'POST' },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Retry request failed.');
      const accepted = (data.results || []).filter((item) => item.retried).length;
      setRetryNotice(
        `${accepted} failed notification${accepted === 1 ? '' : 's'} queued for retry.`,
      );
      await refreshNotifications();
    } catch (error) {
      setRetryNotice(error.message);
    } finally {
      setRetrying('');
    }
  };
  return (
    <>
    <MetricCards items={[
      { label: 'All notifications', value: notifications.length, icon: Send, tone: 'blue' },
      { label: 'Delivered', value: deliveryCounts.delivered, icon: CircleCheck, tone: 'green' },
      { label: 'Queued', value: deliveryCounts.queued, icon: Clock3, tone: 'gold' },
      { label: 'Failed', value: deliveryCounts.failed, icon: TriangleAlert, tone: 'rose' },
    ]} />
    <div className="card recent">
      <div className="card-head">
        <div>
          <h2>Notification outbox</h2>
          <p>Delivery status across channels.</p>
        </div>
        <button className="filter" onClick={() => retry()} disabled={!!retrying}>
          <RefreshCw size={15} /> Retry failed
        </button>
      </div>
      {retryNotice && <p className="muted">{retryNotice}</p>}
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Channel</th>
            <th>Notification</th>
            <th>Status</th>
            <th>Sent</th>
            <th>Attempts</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {pagination.rows.map((n) => (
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
                  ? new Date(n.deliveredAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                  : n.scheduledAt
                    ? new Date(n.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                    : '—'}
              </td>
              <td>
                {n.attempts || n.lastAttemptCount || 0}
                {n.manualRetryCount ? ` · ${n.manualRetryCount} manual retries` : ''}
              </td>
              <td>
                <details>
                  <summary>View</summary>
                  <div className="muted">
                    <b>To:</b> {n.recipient?.address || '—'}
                    <br />
                    <b>Subject:</b> {n.subject || n.template || '—'}
                    <br />
                    <b>Message:</b> {n.body || 'No message body recorded.'}
                    <br />
                    {n.holdReason && (
                      <>
                        <b>Hold:</b> {n.holdReason}
                        <br />
                      </>
                    )}
                    {n.error && (
                      <>
                        <b>Last error:</b> {n.error}
                        <br />
                      </>
                    )}
                    {n.lastError && (
                      <>
                        <b>Previous error:</b> {n.lastError}
                        <br />
                      </>
                    )}
                    {n.retryHistory?.length > 0 && (
                      <>
                        <b>Retry history:</b>{' '}
                        {n.retryHistory
                          .map(
                            (entry) =>
                              `${new Date(entry.attemptedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} (${entry.attempts} attempts${entry.error ? `: ${entry.error}` : ''})`,
                          )
                          .join(' · ')}
                        <br />
                      </>
                    )}
                    {n.fallback && (
                      <>
                        <b>Fallback:</b> {n.fallback.channel || 'configured'}
                        {n.fallbackDelivery ? ` · ${n.fallbackDelivery.status}` : ''}
                        <br />
                      </>
                    )}
                    {n.status === 'failed' && (
                      <button className="filter" disabled={!!retrying} onClick={() => retry(n._id)}>
                        {retrying === n._id ? 'Retrying…' : 'Retry this'}
                      </button>
                    )}
                  </div>
                </details>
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
          {!notifications.length && (
            <tr>
              <td colSpan={8} className="muted">
                No notifications have been recorded yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <TablePagination pagination={pagination} itemLabel="notifications" />
    </div>
    </>
  );
}
