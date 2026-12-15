/**
 * Notifications Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { staffFetch } from '../auth.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
import { ToastContext } from '../components/ToastContext.jsx';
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
  const showToast = React.useContext(ToastContext);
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
  const [query, setQuery] = React.useState('');
  const [channel, setChannel] = React.useState('All channels');
  const [status, setStatus] = React.useState('All statuses');
  const filteredNotifications = notifications.filter((notification) => {
    const searchable = [notification.recipient?.name, notification.studentId, notification.channel,
      notification.template, notification.action, notification.subject, notification.status];
    return searchable.some((value) => String(value || '').toLowerCase().includes(query.toLowerCase())) &&
      (channel === 'All channels' || String(notification.channel || '').toLowerCase() === channel.toLowerCase()) &&
      (status === 'All statuses' || String(notification.status || '').toLowerCase() === status.toLowerCase());
  });
  const pagination = useTablePagination(filteredNotifications, 10, `${query}|${channel}|${status}`);
  const notificationChannels = [...new Set(notifications.map((item) => item.channel).filter(Boolean))];
  // Keep queue states available even when the current outbox has no rows in them.
  const notificationStatuses = [...new Set([
    'queued', 'processing', 'delivered', 'failed', 'paused', 'skipped',
    ...notifications.map((item) => String(item.status || '').toLowerCase()).filter(Boolean),
  ])];
  const deliveryCounts = notifications.reduce((counts, notification) => {
    const status = String(notification.status || 'queued').toLowerCase();
    if (['delivered', 'sent', 'success'].includes(status)) counts.delivered += 1;
    else if (['failed', 'error', 'bounced'].includes(status)) counts.failed += 1;
    else if (status === 'queued') counts.queued += 1;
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
      showToast('Retry queued', `${accepted} failed notification${accepted === 1 ? '' : 's'} queued for retry.`);
    } catch (error) {
      setRetryNotice(error.message);
      showToast('Could not retry notifications', error.message, 'error');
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
      <TableSectionHeader
        title="Notification outbox"
        description="Delivery status across channels."
        meta={<span className="badge onboard">{filteredNotifications.length} messages</span>}
        actions={<button className="filter" onClick={() => retry()} disabled={!!retrying}>
          <RefreshCw size={15} /> Retry failed
        </button>}
        search={<label className="search">
          <Search size={16} />
          <input
            aria-label="Search notifications"
            placeholder="Search recipient, channel or message…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>}
        filters={<>
          <select aria-label="Filter notifications by channel" value={channel} onChange={(event) => setChannel(event.target.value)}>
            <option>All channels</option>
            {notificationChannels.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select aria-label="Filter notifications by status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option>All statuses</option>
            {notificationStatuses.map((item) => <option key={item} value={item}>
              {item[0].toUpperCase() + item.slice(1)}
            </option>)}
          </select>
        </>}
      />
      {retryNotice && <p className="muted">{retryNotice}</p>}
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Channel</th>
            <th>Notification</th>
            <th>Status</th>
            <th>Scheduled / sent</th>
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
                  <summary className="notification-details-toggle">
                    <span className="notification-details-view">View</span>
                    <span className="notification-details-hide">Hide</span>
                  </summary>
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
            </tr>
          ))}
          {!pagination.rows.length && (
            <tr>
              <td colSpan={7} className="muted">
                {notifications.length ? 'No notifications match these filters.' : 'No notifications have been recorded yet.'}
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
