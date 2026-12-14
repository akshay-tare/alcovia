/**
 * Staff Session — Admin client service.
 *
 * Centralizing browser session behavior keeps authentication handling consistent across Admin workspaces.
 */

const key = 'alcovia:staff-session';
/** Read the current signed-in Admin/CRO session, tolerating a stale or malformed browser value. */
export function readStaffSession() {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
/** Persist the API-issued staff session for the current browser tab. */
export function saveStaffSession(session) {
  sessionStorage.setItem(key, JSON.stringify(session));
}
/** Remove staff credentials on sign-out so later requests cannot reuse them. */
export function clearStaffSession() {
  sessionStorage.removeItem(key);
}
/** Attach the stored bearer token to a staff API call without exposing it to page components. */
export async function staffFetch(url, options = {}) {
  const session = readStaffSession();
  const headers = new Headers(options.headers || {});
  if (session?.token) headers.set('Authorization', 'Bearer ' + session.token);
  return fetch(url, {
    ...options,
    headers,
  });
}
