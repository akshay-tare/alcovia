import React, { useState } from 'react';
import { ShieldCheck, Mail, LockKeyhole, ArrowRight, RefreshCw } from 'lucide-react';
import { saveStaffSession } from '../services/staffSession.js';
export function AuthGate({ onLogin }) {
  const [role, setRole] = useState('admin'),
    [email, setEmail] = useState(''),
    [otp, setOtp] = useState(''),
    [otpSent, setOtpSent] = useState(false);
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const endpoint =
        role === 'admin'
          ? '/api/admin/auth/login'
          : `/api/cro/auth/otp/${otpSent ? 'verify' : 'request'}`;
      const body =
        role === 'admin'
          ? {
              username,
              password,
            }
          : otpSent
            ? {
                email,
                code: otp,
              }
            : {
                email,
              };
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to sign in.');
      if (role === 'cro' && !otpSent) {
        setOtpSent(true);
        setNotice('Check the mock email inbox for your six-digit sign-in code.');
        return;
      }
      const session = {
        ...data,
      };
      saveStaffSession(session);
      onLogin(session);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="staff-auth">
      <form className="staff-auth-card" onSubmit={submit}>
        <img src="/alcovia-horizontal.svg" alt="Alcovia" />
        <span className="staff-auth-icon">
          <ShieldCheck size={22} />
        </span>
        <h1>Welcome back</h1>
        <p>Sign in to the Alcovia operations workspace.</p>
        <div className="staff-role-tabs">
          <button
            type="button"
            className={role === 'admin' ? 'selected' : ''}
            onClick={() => {
              setRole('admin');
              setError('');
              setNotice('');
            }}
          >
            Admin
          </button>
          <button
            type="button"
            className={role === 'cro' ? 'selected' : ''}
            onClick={() => {
              setRole('cro');
              setError('');
              setNotice('');
            }}
          >
            CRO
          </button>
        </div>
        {role === 'admin' ? (
          <>
            <label>
              Username
              <div className="staff-input">
                <LockKeyhole size={17} />
                <input
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Admin username"
                />
              </div>
            </label>
            <label>
              Password
              <div className="staff-input">
                <LockKeyhole size={17} />
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                />
              </div>
            </label>
          </>
        ) : (
          <>
            <label>
              Work email
              <div className="staff-input">
                <Mail size={17} />
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@alcovia.in"
                  disabled={otpSent}
                />
              </div>
            </label>
            {otpSent && (
              <label>
                Six-digit code
                <div className="staff-input">
                  <LockKeyhole size={17} />
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter code"
                  />
                </div>
              </label>
            )}
          </>
        )}
        {error && <div className="staff-error">{error}</div>}
        {notice && <div className="staff-notice">{notice}</div>}
        <button className="staff-submit" disabled={busy}>
          {busy ? 'Please wait…' : role === 'cro' && !otpSent ? 'Send sign-in code' : 'Sign in'}{' '}
          <ArrowRight size={17} />
        </button>
        {role === 'cro' && otpSent && (
          <button
            className="staff-resend"
            type="button"
            onClick={() => {
              setOtpSent(false);
              setOtp('');
              setNotice('');
            }}
          >
            <RefreshCw size={14} /> Use another email or request a new code
          </button>
        )}
      </form>
    </main>
  );
}
