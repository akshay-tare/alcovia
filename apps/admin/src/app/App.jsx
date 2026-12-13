import { useState } from 'react';
import { AuthGate, readStaffSession, clearStaffSession } from '../auth.jsx';
import AdminDashboard from './AdminDashboard.jsx';
export default function App() {
  const [staff, setStaff] = useState(() => readStaffSession());
  const logout = () => {
    clearStaffSession();
    setStaff(null);
  };
  if (!staff) return <AuthGate onLogin={setStaff} />;
  return <AdminDashboard staff={staff} onLogout={logout} />;
}
