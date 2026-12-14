/**
 * Mock Api — Mocks API service.
 *
 * A single API boundary keeps simulated payments and receiver inboxes consistent with backend-owned records.
 */

async function readJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}
export async function createMockPayment(payment) {
  const response = await fetch('/api/payments/mock', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payment),
  });
  return readJson(response);
}
export async function listMockPayments() {
  const response = await fetch('/api/mock/payments');
  return response.ok ? response.json() : [];
}
export async function listMockAccounts(channel) {
  const response = await fetch('/api/mock/accounts?channel=' + encodeURIComponent(channel));
  return response.json();
}
export async function readMockInbox(channel, address) {
  const addressQuery = address ? '?address=' + encodeURIComponent(address) : '';
  const response = await fetch('/api/mock/inbox/' + encodeURIComponent(channel) + addressQuery);
  return response.json();
}
export async function markMockInboxRead(channel, address, messageIds = []) {
  const response = await fetch(
    '/api/mock/inbox/' +
      encodeURIComponent(channel) +
      '/read?address=' +
      encodeURIComponent(address),
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageIds }),
    },
  );
  return readJson(response);
}
