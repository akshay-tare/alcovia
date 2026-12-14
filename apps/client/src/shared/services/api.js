/**
 * Api — client API service.
 *
 * A shared request boundary keeps authentication, error handling, and API paths consistent across student, parent, and onboarding flows.
 */

export const istDayKey = (value) => {
  // Daily activity belongs to the student's India calendar day, independent of browser timezone.
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};
export async function apiRequest(path, options = {}) {
  // Parent and student tokens are separate so a family account cannot cross-use another role's session.
  const token = sessionStorage.getItem(
    path.startsWith('/api/parent/') ? 'alcovia:parent-auth-token' : 'alcovia:auth-token',
  );
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token
        ? {
            Authorization: `Bearer ${token}`,
          }
        : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'The request could not be completed.');
    error.status = response.status;
    throw error;
  }
  return data;
}
