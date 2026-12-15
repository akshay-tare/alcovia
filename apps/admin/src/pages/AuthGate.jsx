/**
 * Auth Gate — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  Mail,
  LockKeyhole,
  ArrowRight,
  RefreshCw,
  LayoutDashboard,
  Smartphone,
  BookOpen,
  ExternalLink,
  CreditCard,
} from 'lucide-react';
import { saveStaffSession } from '../services/staffSession.js';
export function AuthGate({ onLogin }) {
  // Admin uses environment-backed credentials; CROs use a separate email OTP challenge.
  const [role, setRole] = useState('admin'),
    [email, setEmail] = useState(''),
    [otp, setOtp] = useState(''),
    [otpSent, setOtpSent] = useState(false);
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const appLinks = [
    {
      title: 'Razorpay payment page',
      description: 'Open the shareable simulated Razorpay course checkout.',
      href: isLocal
        ? 'http://localhost:5175/razorpay'
        : 'https://alcovia-mock.passifle.com/razorpay',
      variant: 'sales',
      icon: CreditCard,
    },
    {
      title: 'Client app',
      description: 'Parent and student onboarding, learning, and family tools.',
      href: isLocal ? 'http://localhost:5173' : 'https://alcovia-app.passifle.com/',
      variant: 'client',
      icon: Smartphone,
    },
    {
      title: 'Mock services',
      description: 'Explore simulated payments and email, SMS, and WhatsApp inboxes.',
      href: isLocal ? 'http://localhost:5175' : 'https://alcovia-mock.passifle.com/',
      variant: 'mocks',
      icon: LayoutDashboard,
    },
    {
      title: 'User guide',
      description: 'Instructions for Admins, CROs, parents, students, and operators.',
      href: 'https://github.com/akshay-tare/alcovia/blob/main/user-guide/README.md',
      variant: 'guide',
      icon: BookOpen,
    },
  ];
  const submit = async (e) => {
    // The first CRO submit requests a code; the next verifies it before a staff session is stored.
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
      <div className="staff-auth-layout">
        <section className="staff-auth-overview" aria-labelledby="staff-auth-heading">
          <span className="staff-auth-eyebrow">Alcovia workspace</span>
          <h1 id="staff-auth-heading">One workspace. Every step forward.</h1>
          <p className="staff-auth-intro">
            Coordinate onboarding and engagement across the Alcovia family of apps.
          </p>
          <nav className="staff-app-links" aria-label="Alcovia apps and resources">
            {appLinks.map(({ title, description, href, variant, icon: Icon }) => (
              <a
                key={title}
                className={`staff-app-link staff-app-link--${variant}`}
                href={href}
                target="_blank"
                rel="noreferrer"
              >
                <span className="staff-app-link-icon">
                  <Icon size={19} />
                </span>
                <span className="staff-app-link-copy">
                  <strong>{title}</strong>
                  <small>{description}</small>
                  <span className="staff-app-link-url">{href}</span>
                </span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            ))}
          </nav>
        </section>

        <form className="staff-auth-card" onSubmit={submit}>
          <img className="staff-auth-form-brand" src="/alcovia-horizontal.svg" alt="Alcovia" />
          <span className="staff-auth-icon">
            <ShieldCheck size={22} />
          </span>
          <h2>Welcome back</h2>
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
          {role === 'admin' ? (
            <div className="staff-auth-credential-hint">
              <span>Admin sign-in credentials</span>
              <div>
                <b>Username</b>
                <code>admin</code>
              </div>
              <div>
                <b>Password</b>
                <code>alcovia-admin-local</code>
              </div>
            </div>
          ) : null}
        </form>
      </div>
    </main>
  );
}
