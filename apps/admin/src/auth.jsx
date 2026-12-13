import React, { useState } from 'react';
import { ShieldCheck, Mail, LockKeyhole, ArrowRight, RefreshCw, Bell, CheckCheck } from 'lucide-react';

const key = 'alcovia:staff-session';
export function readStaffSession() {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return null; }
}
export function clearStaffSession() { sessionStorage.removeItem(key); }
export async function staffFetch(url, options = {}) {
  const session = readStaffSession();
  const headers = new Headers(options.headers || {});
  if (session?.token) headers.set('Authorization', `Bearer ${session.token}`);
  return fetch(url, { ...options, headers });
}

export function NotificationBell({ role }) {
  const [open, setOpen] = useState(false), [items, setItems] = useState([]), [unread, setUnread] = useState(0), [loading, setLoading] = useState(false);
  const base = role === 'cro' ? '/api/cro/notifications' : '/api/admin/staff-notifications';
  const refresh = React.useCallback(async () => {
    setLoading(true);
    try { const response = await staffFetch(base); if (response.ok) { const data = await response.json(); setItems(data.items); setUnread(data.unread); } }
    catch {} finally { setLoading(false); }
  }, [base]);
  React.useEffect(() => { refresh(); }, [refresh]);
  React.useEffect(() => {
    let stopped = false, controller;
    const connect = async () => {
      try {
        controller = new AbortController();
        const response = await staffFetch('/api/staff/notifications/stream', { signal: controller.signal });
        if (!response.ok || !response.body) throw new Error('Notification stream unavailable');
        refresh();
        const reader = response.body.getReader(), decoder = new TextDecoder(); let buffer = '';
        while (!stopped) {
          const { value, done } = await reader.read(); if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n'); buffer = frames.pop() || '';
          for (const frame of frames) {
            const line = frame.split('\n').find(row => row.startsWith('data: ')); if (!line) continue;
            try { const item = JSON.parse(line.slice(6)); setItems(previous => [item, ...previous.filter(row => row._id !== item._id)].slice(0, 100)); setUnread(value => value + 1); } catch {}
          }
        }
      } catch { if (!stopped) await new Promise(resolve => setTimeout(resolve, 3000)); }
      if (!stopped) connect();
    };
    connect(); return () => { stopped = true; controller?.abort(); };
  }, [role, refresh]);
  const mark = async (id) => { await staffFetch(`${base}/${encodeURIComponent(id)}/read`, { method: 'PATCH' }); setItems(rows => rows.map(row => row._id === id ? { ...row, read: true } : row)); setUnread(count => Math.max(0, count - 1)); };
  const markAll = async () => { await staffFetch(`${base}/read-all`, { method: 'PATCH' }); setItems(rows => rows.map(row => ({ ...row, read: true }))); setUnread(0); };
  return <div className="staff-notification-wrap"><button className="icon-btn" aria-label="Notifications" aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next) refresh(); }}><Bell size={19}/>{unread>0&&<i/>}</button>{open&&<><button className="notification-dismiss" aria-label="Close notifications" onClick={()=>setOpen(false)}/><section className="staff-notification-popover"><header><div><b>Notifications</b><small>{unread ? `${unread} unread` : 'You’re all caught up'}</small></div>{unread>0&&<button onClick={markAll}><CheckCheck size={15}/> Mark all read</button>}</header><div className="staff-notification-list">{loading&&!items.length?<p className="staff-notification-empty">Loading notifications…</p>:items.length?items.map(item=><button className={'staff-notification-item '+(!item.read?'unread':'')} key={item._id} onClick={()=>{if(!item.read)mark(item._id)}}><span className="staff-notification-dot"/><span><b>{item.title}</b><small>{item.message}</small><time>{new Date(item.createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</time></span></button>):<p className="staff-notification-empty">No notifications yet.</p>}</div></section></>}</div>;
}

export function AuthGate({ onLogin }) {
  const [role, setRole] = useState('admin'), [email, setEmail] = useState(''), [otp, setOtp] = useState(''), [otpSent, setOtpSent] = useState(false);
  const [username, setUsername] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const endpoint = role === 'admin' ? '/api/admin/auth/login' : `/api/cro/auth/otp/${otpSent ? 'verify' : 'request'}`;
      const body = role === 'admin' ? { username, password } : otpSent ? { email, code: otp } : { email };
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to sign in.');
      if (role === 'cro' && !otpSent) { setOtpSent(true); setNotice('Check the mock email inbox for your six-digit sign-in code.'); return; }
      const session = { ...data }; sessionStorage.setItem(key, JSON.stringify(session)); onLogin(session);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return <main className="staff-auth"><form className="staff-auth-card" onSubmit={submit}>
    <img src="/alcovia-horizontal.svg" alt="Alcovia"/><span className="staff-auth-icon"><ShieldCheck size={22}/></span>
    <h1>Welcome back</h1><p>Sign in to the Alcovia operations workspace.</p>
    <div className="staff-role-tabs"><button type="button" className={role==='admin'?'selected':''} onClick={()=>{setRole('admin');setError('');setNotice('')}}>Admin</button><button type="button" className={role==='cro'?'selected':''} onClick={()=>{setRole('cro');setError('');setNotice('')}}>CRO</button></div>
    {role==='admin' ? <><label>Username<div className="staff-input"><LockKeyhole size={17}/><input required autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Admin username"/></div></label><label>Password<div className="staff-input"><LockKeyhole size={17}/><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password"/></div></label></> : <><label>Work email<div className="staff-input"><Mail size={17}/><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@alcovia.in" disabled={otpSent}/></div></label>{otpSent&&<label>Six-digit code<div className="staff-input"><LockKeyhole size={17}/><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="Enter code"/></div></label>}</>}
    {error&&<div className="staff-error">{error}</div>}{notice&&<div className="staff-notice">{notice}</div>}
    <button className="staff-submit" disabled={busy}>{busy?'Please wait…':role==='cro'&&!otpSent?'Send sign-in code':'Sign in'} <ArrowRight size={17}/></button>
    {role==='cro'&&otpSent&&<button className="staff-resend" type="button" onClick={()=>{setOtpSent(false);setOtp('');setNotice('')}}><RefreshCw size={14}/> Use another email or request a new code</button>}
  </form></main>;
}

