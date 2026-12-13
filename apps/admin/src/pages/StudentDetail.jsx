import { staffFetch } from '../auth.jsx';
import React from 'react';
import { Mail, Smartphone } from 'lucide-react';
export function StudentDetail({ student, onBack, isCro = false }) {
  const [notifications, setNotifications] = React.useState([]),
    [busy, setBusy] = React.useState(false),
    [notice, setNotice] = React.useState('');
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
      const rows = await staffFetch(notificationUrl);
      if (rows.ok) setNotifications(await rows.json());
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };
  const stage = student?.stage || 'Unknown';
  return (
    <>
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
      </div>
      {notice && <p className="muted">{notice}</p>}
      <div className="workspace-grid">
        <section className="card">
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
                </small>
              </div>
            ))
          ) : (
            <p className="muted">No notification history for this student yet.</p>
          )}
        </section>
        <section className="card">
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
          <h2>Student profile</h2>
          <p className="muted">
            Grade: {student?.grade || 'Not provided'} · Parent + student CRO:{' '}
            {student?.cro || 'Unassigned'}
          </p>
        </section>
      </div>
    </>
  );
}
