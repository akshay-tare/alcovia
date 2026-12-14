/**
 * Notification Bell — reusable Admin component.
 *
 * Shared interaction and presentation stay consistent across workspaces when this behavior is implemented once.
 */

import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { staffFetch } from '../services/staffSession.js';
import { ToastContext } from './ToastContext.jsx';
export function NotificationBell({ role }) {
  const showToast = React.useContext(ToastContext);
  const [open, setOpen] = useState(false),
    [items, setItems] = useState([]),
    [unread, setUnread] = useState(0),
    [loading, setLoading] = useState(false);
  // Keep the same bell UI for both roles while letting the API enforce each role's data scope.
  const base = role === 'cro' ? '/api/cro/notifications' : '/api/admin/staff-notifications';
  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await staffFetch(base);
      if (response.ok) {
        const data = await response.json();
        setItems(data.items);
        setUnread(data.unread);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [base]);
  React.useEffect(() => {
    refresh();
  }, [refresh]);
  React.useEffect(() => {
    let stopped = false,
      controller;
    // Stream new notifications so the badge updates immediately, then reconnect after interruptions.
    const connect = async () => {
      try {
        controller = new AbortController();
        const response = await staffFetch('/api/staff/notifications/stream', {
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error('Notification stream unavailable');
        refresh();
        const reader = response.body.getReader(),
          decoder = new TextDecoder();
        let buffer = '';
        while (!stopped) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {
            stream: true,
          });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const line = frame.split('\n').find((row) => row.startsWith('data: '));
            if (!line) continue;
            try {
              const item = JSON.parse(line.slice(6));
              setItems((previous) =>
                [item, ...previous.filter((row) => row._id !== item._id)].slice(0, 100),
              );
              setUnread((value) => value + 1);
            } catch {}
          }
        }
      } catch {
        if (!stopped) await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      if (!stopped) connect();
    };
    connect();
    return () => {
      stopped = true;
      controller?.abort();
    };
  }, [role, refresh]);
  const mark = async (id) => {
    try {
      const response = await staffFetch(`${base}/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
      if (!response.ok) throw new Error('The notification could not be marked as read.');
      setItems((rows) => rows.map((row) => row._id === id ? { ...row, read: true } : row));
      setUnread((count) => Math.max(0, count - 1));
      showToast('Notification marked as read', 'The notification has been updated.');
    } catch (error) {
      showToast('Could not update notification', error.message, 'error');
    }
  };
  const markAll = async () => {
    try {
      const response = await staffFetch(`${base}/read-all`, { method: 'PATCH' });
      if (!response.ok) throw new Error('Notifications could not be marked as read.');
      setItems((rows) => rows.map((row) => ({ ...row, read: true })));
      setUnread(0);
      showToast('Notifications marked as read', 'All notifications are now marked as read.');
    } catch (error) {
      showToast('Could not update notifications', error.message, 'error');
    }
  };
  return (
    <div className="staff-notification-wrap">
      <button
        className="icon-btn"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) refresh();
        }}
      >
        <Bell size={19} />
        {unread > 0 && <i />}
      </button>
      {open && (
        <>
          <button
            className="notification-dismiss"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />
          <section className="staff-notification-popover">
            <header>
              <div>
                <b>Notifications</b>
                <small>{unread ? `${unread} unread` : 'You’re all caught up'}</small>
              </div>
              {unread > 0 && (
                <button onClick={markAll}>
                  <CheckCheck size={15} /> Mark all read
                </button>
              )}
            </header>
            <div className="staff-notification-list">
              {loading && !items.length ? (
                <p className="staff-notification-empty">Loading notifications…</p>
              ) : items.length ? (
                items.map((item) => (
                  <button
                    className={'staff-notification-item ' + (!item.read ? 'unread' : '')}
                    key={item._id}
                    onClick={() => {
                      if (!item.read) mark(item._id);
                    }}
                  >
                    <span className="staff-notification-dot" />
                    <span>
                      <b>{item.title}</b>
                      <small>{item.message}</small>
                      <time>
                        {new Date(item.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })}
                      </time>
                    </span>
                  </button>
                ))
              ) : (
                <p className="staff-notification-empty">No notifications yet.</p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
