/**
 * Auth — Admin application module.
 *
 * This module supports the Admin workspace while keeping application-wide behavior reusable across pages.
 */

export { AuthGate } from './pages/AuthGate.jsx';
export { NotificationBell } from './components/NotificationBell.jsx';
export {
  readStaffSession,
  saveStaffSession,
  clearStaffSession,
  staffFetch,
} from './services/staffSession.js';
