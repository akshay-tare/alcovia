/**
 * Staff Session — Admin client service.
 *
 * Centralizing browser session behavior keeps authentication handling consistent across Admin workspaces.
 */

const key = 'alcovia:staff-session';
export function readStaffSession() {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
export function saveStaffSession(session) {
  sessionStorage.setItem(key, JSON.stringify(session));
}
export function clearStaffSession() {
  sessionStorage.removeItem(key);
}
export async function staffFetch(url, options = {}) {
  const session = readStaffSession();
  const headers = new Headers(options.headers || {});
  if (session?.token) headers.set('Authorization', 'Bearer ' + session.token);
  return fetch(url, {
    ...options,
    headers,
  });
}
