/**
 * Attention Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { CircleCheck, TriangleAlert, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
function AdminAttentionPage() {
  const [requests, setRequests] = React.useState([]),
    [sending, setSending] = React.useState(''),
    [error, setError] = React.useState(''),
    [attention, setAttention] = React.useState([]),
    [requestQuery, setRequestQuery] = React.useState(''),
    [requestStatus, setRequestStatus] = React.useState('All statuses');
  const filteredRequests = requests.filter((row) =>
    [row.parentName, row.parentEmail, row.parentPhone, row.status].some((value) =>
      String(value || '').toLowerCase().includes(requestQuery.toLowerCase()),
      ) && (requestStatus === 'All statuses' || String(row.status || '').toLowerCase() === requestStatus.toLowerCase()),
  );
  const requestPagination = useTablePagination(filteredRequests, 10, `${requestQuery}|${requestStatus}`);
  // Load link requests and operational issues together so both cards share one refresh cycle.
  const refresh = React.useCallback(async () => {
    try {
      const [r, a] = await Promise.all([
        staffFetch('/api/admin/link-requests'),
        staffFetch('/api/admin/attention'),
      ]);
      if (r.ok) setRequests(await r.json());
      if (a.ok) setAttention(await a.json());
    } catch {}
  }, []);
  const resolve = async (row) => {
    // Contact complaints and student contact reviews have different endpoints and record IDs.
    if (row.kind === 'contact') {
      await staffFetch(`/api/admin/contact-issues/${encodeURIComponent(row.issueId)}/resolve`, {
        method: 'PATCH',
      });
    } else if (row.kind === 'student-contact') {
      await staffFetch(`/api/admin/students/${encodeURIComponent(row.studentId)}/contact-review`, {
        method: 'PATCH',
      });
    } else return;
    await refresh();
  };
  React.useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);
  const send = async (id) => {
    // Only send after an explicit admin action; the API rotates and dispatches a fresh secure link.
    setSending(id);
    setError('');
    try {
      const r = await staffFetch(`/api/admin/link-requests/${id}/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sentBy: 'Admin',
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Unable to send the link.');
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setSending('');
    }
  };
  return (
    <>
      <section className="card recent">
        <TableSectionHeader
          title="Parent link requests"
          description="Expired onboarding links waiting for an admin to issue a fresh secure link."
          meta={<span className="badge onboard">{requests.filter((x) => x.status === 'pending').length} pending</span>}
          search={<label className="search">
            <Search size={16} />
            <input placeholder="Search parent, email or mobile…" value={requestQuery} onChange={(event) => setRequestQuery(event.target.value)} />
          </label>}
          filters={<select aria-label="Filter parent link requests" value={requestStatus} onChange={(event) => setRequestStatus(event.target.value)}>
            <option>All statuses</option>
            {[...new Set(requests.map((row) => row.status).filter(Boolean))].map((status) => <option key={status}>{status}</option>)}
          </select>}
        />
        {error && <p className="form-error">{error}</p>}
        {requests.length ? (
          <>
            <div className="table-wrap">
              <table>
              <thead>
                <tr>
                  <th>Parent</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {requestPagination.rows.map((x) => (
                  <tr key={x._id}>
                    <td>
                      <b>{x.parentName}</b>
                    </td>
                    <td>{x.parentEmail}</td>
                    <td>{x.parentPhone}</td>
                    <td>
                      {new Date(x.createdAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })}
                    </td>
                    <td>
                      <span
                        className={'badge ' + (x.status === 'pending' ? 'attention' : 'active-b')}
                      >
                        {x.status}
                      </span>
                    </td>
                    <td>
                      {x.status === 'pending' && (
                        <button
                          className="grant"
                          disabled={sending === x._id}
                          onClick={() => send(x._id)}
                        >
                          {sending === x._id ? 'Sending…' : 'Send link'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
            <TablePagination pagination={requestPagination} itemLabel="requests" />
          </>
        ) : (
          <EmptyState title="No link requests right now">
            Expired onboarding links will appear here when a parent requests a new one.
          </EmptyState>
        )}
      </section>
      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>Needs attention</h2>
            <p>Failed sends, stalled onboarding and contact issues.</p>
          </div>
          <span className="badge attention">{attention.length} open</span>
        </div>
        {attention.length ? (
          <div className="attention-list">
            {attention.map((x) => (
              <div className="attention-item" key={x._id}>
                <div className="warning-icon">
                  <TriangleAlert size={19} />
                </div>
                <div className="attention-copy">
                  <b>
                    {x.title}{' '}
                    <span>
                      ·{' '}
                      {x.studentName ||
                        x.parentName ||
                        x.parentEmail ||
                        x.parentPhone ||
                        'Contact issue'}
                    </span>
                  </b>
                  <p>
                    {x.detail}
                    {x.parentEmail ? ` · ${x.parentEmail}` : ''}
                    {x.parentPhone ? ` · ${x.parentPhone}` : ''}
                  </p>
                  <small>
                    {x.createdAt
                      ? new Date(x.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                      : ''}
                  </small>
                </div>
                <span className={'badge ' + (x.severity === 'High' ? 'attention' : 'onboard')}>
                  {x.severity}
                </span>
                {['contact', 'student-contact'].includes(x.kind) && (
                  <button className="filter" onClick={() => resolve(x)}>
                    Mark reviewed
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={CircleCheck} title="You're all caught up">
            Failed sends, stalled onboarding and contact issues will appear here.
          </EmptyState>
        )}
      </section>
    </>
  );
}
function CroAttentionPage() {
  const [rows, setRows] = React.useState([]);
  const [query, setQuery] = React.useState('');
  const filteredRows = rows.filter((row) =>
    [row.studentName, row.parentName, row.parentEmail, row.parentPhone, row.stage, row.attentionReason]
      .some((value) => String(value || '').toLowerCase().includes(query.toLowerCase())),
  );
  const pagination = useTablePagination(filteredRows, 10, query);
  React.useEffect(() => {
    let alive = true;
    const refresh = () =>
      staffFetch('/api/cro/attention')
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => alive && setRows(d))
        .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <section className="card recent">
      <TableSectionHeader
        title="My follow-ups"
        description="Only assigned families with overdue onboarding or a pending parent request."
        meta={<span className={'badge ' + (filteredRows.length ? 'attention' : 'active-b')}>{filteredRows.length} open</span>}
        search={<label className="search">
          <Search size={16} />
          <input placeholder="Search follow-ups…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>}
      />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Parent</th>
              <th>Contact</th>
              <th>Stage</th>
              <th>Action needed</th>
            </tr>
          </thead>
          <tbody>
            {pagination.rows.map((student, i) => (
              <tr key={student._id}>
                <td>
                  <div className="student">
                    <div className={'person p' + (i % 5)}>
                      {(student.name || 'Student')
                        .split(' ')
                        .map((x) => x[0])
                        .join('')
                        .slice(0, 2)}
                    </div>
                    <b>{student.name || 'Student'}</b>
                  </div>
                </td>
                <td>{student.parentName || '—'}</td>
                <td>{student.parentPhone || student.parentEmail || '—'}</td>
                <td>
                  <span
                    className={
                      'badge ' + (student.stage === 'Needs attention' ? 'attention' : 'onboard')
                    }
                  >
                    {student.stage}
                  </span>
                </td>
                <td>{student.attentionReason}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="muted">No assigned families need attention right now.</p>}
      </div>
      <TablePagination pagination={pagination} itemLabel="follow-ups" />
    </section>
  );
}
export function AttentionPage({ isCro = false }) {
  return isCro ? <CroAttentionPage /> : <AdminAttentionPage />;
}
