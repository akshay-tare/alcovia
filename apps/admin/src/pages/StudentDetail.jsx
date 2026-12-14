/**
 * Student Detail — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { Mail, Smartphone } from 'lucide-react';
import { ToastContext } from '../components/ToastContext.jsx';
export function StudentDetail({ student, onBack, isCro = false }) {
  const showToast = React.useContext(ToastContext);
  // Detail actions use role-aware API paths so CROs can only manage assigned students.
  const [notifications, setNotifications] = React.useState([]),
    [busy, setBusy] = React.useState(false),
    [notice, setNotice] = React.useState(''),
    [automationPaused, setAutomationPaused] = React.useState(!!student?.automationPaused);
  React.useEffect(
    () => setAutomationPaused(!!student?.automationPaused),
    [student?._id, student?.automationPaused],
  );
  const notificationUrl = isCro
    ? '/api/cro/students/' + encodeURIComponent(student?._id || '') + '/notifications'
    : '/api/admin/notifications?studentId=' + encodeURIComponent(student?._id || '');
  React.useEffect(() => {
    if (!student?._id) return;
    staffFetch(notificationUrl)
      .then((r) => (r.ok ? r.json() : []))
      .then(setNotifications)
      .catch(() => setNotifications([]));
  }, [student?._id, notificationUrl]);
  const resend = async () => {
    setBusy(true);
    setNotice('');
    try {
      const endpoint = isCro
        ? '/api/cro/students/' + encodeURIComponent(student._id) + '/resend'
        : '/api/admin/students/' + encodeURIComponent(student._id) + '/resend';
      const r = await staffFetch(endpoint, {
        method: 'POST',
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not resend the onboarding link.');
      setNotice('A fresh onboarding link has been queued for the parent.');
      showToast('Onboarding link sent', 'A fresh secure link has been sent to the parent.');
      const rows = await staffFetch(notificationUrl);
      if (rows.ok) setNotifications(await rows.json());
    } catch (error) {
      setNotice(error.message);
      showToast('Could not resend onboarding link', error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const toggleAutomation = async () => {
    setBusy(true);
    setNotice('');
    try {
      const paused = !automationPaused;
      const response = await staffFetch(
        `/api/admin/students/${encodeURIComponent(student._id)}/automation`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paused }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not update automation.');
      setAutomationPaused(paused);
      setNotice(
        paused
          ? 'All automated notifications are paused.'
          : 'Automated notifications have resumed.',
      );
      showToast(paused ? 'Notifications paused' : 'Notifications resumed', paused
        ? 'Automated notifications are paused for this student.'
        : 'Automated notifications have resumed for this student.');
      const rows = await staffFetch(notificationUrl);
      if (rows.ok) setNotifications(await rows.json());
    } catch (error) {
      setNotice(error.message);
      showToast('Could not update notifications', error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const stage = student?.stage || 'Unknown';
  return (
    <div className="student-detail-page">
      <button className="text-link" onClick={onBack}>
        ← Back to students
      </button>
      <div className="detail-header card">
        <div className="person p1">
          {(student?.name || 'Student')
            .split(' ')
            .map((x) => x[0])
            .join('')
            .slice(0, 2)}
        </div>
        <div>
          <h2>{student?.name || 'Student'}</h2>
          <p>
            {student?.grade || 'Grade not set'} · Parent: {student?.parentName || '—'} ·{' '}
            {student?.parentEmail || student?.parentPhone || 'No parent contact'}
          </p>
        </div>
        <span
          className={
            'badge ' +
            (stage === 'Active'
              ? 'active-b'
              : stage === 'Needs attention'
                ? 'attention'
                : 'onboard')
          }
        >
          {stage}
        </span>
        {stage === 'Parent onboarding' && (
          <button className="filter" onClick={resend} disabled={busy}>
            {busy ? 'Sending…' : 'Resend parent link'}
          </button>
        )}
        {!isCro && (
          <button className="filter" onClick={toggleAutomation} disabled={busy}>
            {automationPaused ? 'Resume automation' : 'Pause automation'}
          </button>
        )}
      </div>
      {notice && <p className="muted">{notice}</p>}
      <div className="workspace-grid">
        <section className="card student-detail-card">
          <h2>Onboarding timeline</h2>
          {notifications.length ? (
            notifications.map((item) => (
              <div
                className={'event ' + (item.status === 'delivered' ? 'done' : 'queued')}
                key={item._id}
              >
                <i />
                <b>
                  {item.template || item.action || 'Notification'} · {item.channel}
                </b>
                <small>
                  {item.status}
                  {item.createdAt
                    ? ' · ' +
                      new Date(item.createdAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })
                    : ''}
                  {item.holdReason ? ' · ' + item.holdReason : ''}
                  {item.deliveredAt
                    ? ' · Delivered ' +
                      new Date(item.deliveredAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })
                    : ''}
                  {item.attempts || item.lastAttemptCount
                    ? ` · ${item.attempts || item.lastAttemptCount} attempts`
                    : ''}
                </small>
                <div className="muted">
                  <small>
                    <b>To:</b> {item.recipient?.address || '—'}
                    {item.subject ? ` · ${item.subject}` : ''}
                  </small>
                  {item.body && <p>{item.body}</p>}
                  {item.error && (
                    <p>
                      <b>Failure:</b> {item.error}
                    </p>
                  )}
                  {item.lastError && (
                    <p>
                      <b>Previous failure:</b> {item.lastError}
                    </p>
                  )}
                  {item.fallbackDelivery && (
                    <p>
                      <b>Fallback:</b> {item.fallbackDelivery.channel} ·{' '}
                      {item.fallbackDelivery.status}
                    </p>
                  )}
                  {item.manualRetryCount ? <p>Manual retries: {item.manualRetryCount}</p> : null}
                </div>
              </div>
            ))
          ) : (
            <p className="muted">No notification history for this student yet.</p>
          )}
        </section>
        <section className="card student-detail-card">
          <h2>Parent contact</h2>
          <div className="attention-line">
            <Mail />
            <div>
              <b>{student?.parentEmail || 'Email not provided'}</b>
              <small>{student?.parentName || 'Parent / guardian'}</small>
            </div>
          </div>
          <div className="attention-line">
            <Smartphone />
            <div>
              <b>{student?.parentPhone || 'Mobile not provided'}</b>
              <small>{student?.relationship || 'Parent / guardian'}</small>
            </div>
          </div>
          <div className="student-profile-summary">
            <h2>Student profile</h2>
            <p className="muted">
              Grade: {student?.grade || 'Not provided'} · Parent + student CRO:{' '}
              {student?.cro || 'Unassigned'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
