/**
 * App — Admin application shell.
 *
 * This module coordinates workspace navigation and session boundaries while keeping each page focused on its own task.
 */

import { useEffect, useState } from 'react';
import { AuthGate, readStaffSession, clearStaffSession, staffFetch } from '../auth.jsx';
import AdminDashboard from './AdminDashboard.jsx';
export default function App() {
  const [staff, setStaff] = useState(() => readStaffSession());
  const [checkingSession, setCheckingSession] = useState(() => Boolean(readStaffSession()?.token));
  useEffect(() => {
    let active = true;
    const session = readStaffSession();
    if (!session?.token) {
      setCheckingSession(false);
      return () => {
        active = false;
      };
    }
    staffFetch('/api/staff/auth/me')
      .then(async (response) => {
        if (!response.ok) throw new Error('Session expired');
        const identity = await response.json();
        if (active) setStaff({ ...session, ...identity });
      })
      .catch(() => {
        clearStaffSession();
        if (active) setStaff(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);
  // Clear the browser session before returning to login; API authorization remains authoritative.
  const logout = () => {
    clearStaffSession();
    setStaff(null);
  };
  if (checkingSession)
    return (
      <main className="staff-auth">
        <p>Checking your session…</p>
      </main>
    );
  if (!staff) return <AuthGate onLogin={setStaff} />;
  return <AdminDashboard staff={staff} onLogout={logout} />;
}
