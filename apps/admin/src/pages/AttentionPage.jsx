/**
 * Attention Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { CircleCheck, TriangleAlert, Search, Link2, MailWarning, UserRoundCheck } from 'lucide-react';
import { EmptyState } from '../components/EmptyState.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
import { ToastContext } from '../components/ToastContext.jsx';
function AdminAttentionPage() {
  const showToast = React.useContext(ToastContext);
  const [requests, setRequests] = React.useState([]),
    [sending, setSending] = React.useState(''),
    [error, setError] = React.useState(''),
    [attention, setAttention] = React.useState([]),
    [requestQuery, setRequestQuery] = React.useState(''),
    [requestStatus, setRequestStatus] = React.useState('All statuses'),
    [attentionQuery, setAttentionQuery] = React.useState(''),
    [severity, setSeverity] = React.useState('All severities'),
    [activeTab, setActiveTab] = React.useState('issues');
  const filteredRequests = requests.filter((row) =>
    [row.parentName, row.parentEmail, row.parentPhone, row.status].some((value) =>
      String(value || '').toLowerCase().includes(requestQuery.toLowerCase()),
      ) && (requestStatus === 'All statuses' || String(row.status || '').toLowerCase() === requestStatus.toLowerCase()),
  );
  const requestPagination = useTablePagination(filteredRequests, 10, `${requestQuery}|${requestStatus}`);
  const filteredAttention = attention.filter((row) => {
    const searchable = [row.title, row.studentName, row.parentName, row.parentEmail,
      row.parentPhone, row.detail, row.kind, row.severity];
    return searchable.some((value) => String(value || '').toLowerCase().includes(attentionQuery.toLowerCase())) &&
      (severity === 'All severities' || String(row.severity || '').toLowerCase() === severity.toLowerCase());
  });
  const attentionPagination = useTablePagination(filteredAttention, 10, `${attentionQuery}|${severity}`);
  const pendingLinks = requests.filter((row) => row.status === 'pending').length;
  const highPriority = attention.filter((row) => String(row.severity || '').toLowerCase() === 'high').length;
  const contactReviews = attention.filter((row) => ['contact', 'student-contact'].includes(row.kind)).length;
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
    if (row.kind !== 'contact' && row.kind !== 'student-contact') return;
    try {
      const response = row.kind === 'contact'
        ? await staffFetch(`/api/admin/contact-issues/${encodeURIComponent(row.issueId)}/resolve`, { method: 'PATCH' })
        : await staffFetch(`/api/admin/students/${encodeURIComponent(row.studentId)}/contact-review`, { method: 'PATCH' });
      if (!response.ok) throw new Error('Unable to mark this contact issue as reviewed.');
      await refresh();
      showToast('Issue reviewed', 'The contact issue has been marked as reviewed.');
    } catch (actionError) {
      showToast('Could not review issue', actionError.message, 'error');
    }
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
      showToast('Onboarding link sent', 'A fresh secure link was dispatched to the parent.');
    } catch (e) {
      setError(e.message);
      showToast('Could not send link', e.message, 'error');
    } finally {
      setSending('');
    }
  };
  return (
    <div className="admin-attention-workspace">
      <MetricCards className="attention-summary-metrics" items={[
        { label: 'Pending link requests', value: pendingLinks, icon: Link2, tone: 'gold' },
        { label: 'Open issues', value: attention.length, icon: TriangleAlert, tone: 'rose' },
        { label: 'High priority', value: highPriority, icon: MailWarning, tone: 'rose' },
        { label: 'Contact reviews', value: contactReviews, icon: UserRoundCheck, tone: 'blue' },
      ]} />
      <div className="attention-tabs" role="tablist" aria-label="Needs attention views">
        <button
          id="attention-tab-issues"
          type="button"
          role="tab"
          aria-selected={activeTab === 'issues'}
          aria-controls="attention-panel-issues"
          className={activeTab === 'issues' ? 'active' : ''}
          onClick={() => setActiveTab('issues')}
        >
          <TriangleAlert size={16} aria-hidden="true" />
          <span className="attention-tab-label">Open issues</span>
          <span className="attention-tab-count">{attention.length}</span>
        </button>
        <button
          id="attention-tab-requests"
          type="button"
          role="tab"
          aria-selected={activeTab === 'requests'}
          aria-controls="attention-panel-requests"
          className={activeTab === 'requests' ? 'active' : ''}
          onClick={() => setActiveTab('requests')}
        >
          <Link2 size={16} aria-hidden="true" />
          <span className="attention-tab-label">Parent link requests</span>
          <span className="attention-tab-count">{pendingLinks}</span>
        </button>
      </div>
      {activeTab === 'requests' && <section
        className="card recent"
        id="attention-panel-requests"
        role="tabpanel"
        aria-labelledby="attention-tab-requests"
        tabIndex={0}
      >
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
      </section>}
      {activeTab === 'issues' && <section
        className="card recent"
        id="attention-panel-issues"
        role="tabpanel"
        aria-labelledby="attention-tab-issues"
        tabIndex={0}
      >
        <TableSectionHeader
          title="Open issues"
          description="Failed sends, stalled onboarding and contact issues."
          meta={<span className="badge attention">{filteredAttention.length} open</span>}
          search={<label className="search">
            <Search size={16} />
            <input placeholder="Search issue, student or contact…" value={attentionQuery} onChange={(event) => setAttentionQuery(event.target.value)} />
          </label>}
          filters={<select aria-label="Filter issues by severity" value={severity} onChange={(event) => setSeverity(event.target.value)}>
            <option>All severities</option>
            {[...new Set(attention.map((row) => row.severity).filter(Boolean))].map((item) => <option key={item}>{item}</option>)}
          </select>}
        />
        {filteredAttention.length ? (
          <div className="attention-list">
            {attentionPagination.rows.map((x) => (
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
                <span className={'badge ' + (String(x.severity || '').toLowerCase() === 'high' ? 'attention' : 'onboard')}>
                  {x.severity || 'Needs review'}
                </span>
                {['contact', 'student-contact'].includes(x.kind) && (
                  <button className="filter" onClick={() => resolve(x)}>
                    Mark reviewed
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : attention.length ? (
          <EmptyState title="No issues match these filters">
            Try another search or severity to see the remaining open issues.
          </EmptyState>
        ) : (
          <EmptyState icon={CircleCheck} title="You're all caught up">
            Failed sends, stalled onboarding and contact issues will appear here.
          </EmptyState>
        )}
        {filteredAttention.length > 0 && (
          <TablePagination pagination={attentionPagination} itemLabel="issues" />
        )}
      </section>}
    </div>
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
