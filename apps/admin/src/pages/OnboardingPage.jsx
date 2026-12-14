/** Admin directory and response detail for published student onboarding journeys. */

import React from 'react';
import { ArrowLeft, ClipboardList, Search, CircleCheck, Clock3 } from 'lucide-react';
import { staffFetch } from '../auth.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';

const formatDate = (value, withTime = false) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        ...(withTime ? { timeStyle: 'short' } : {}),
      })
    : '—';

export function OnboardingPage({ onSelect }) {
  // This directory reads saved response summaries, then passes one record to the detail view.
  const [rows, setRows] = React.useState([]);
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState('All progress');

  React.useEffect(() => {
    // Refresh periodically so submissions from the client app appear without a manual reload.
    let active = true;
    const load = () =>
      staffFetch('/api/admin/onboarding')
        .then((response) => (response.ok ? response.json() : []))
        .then((data) => active && setRows(Array.isArray(data) ? data : []))
        .catch(() => active && setRows([]));
    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const filtered = rows.filter((row) => {
    const complete = Boolean(row.setupCompletedAt);
    const matchesStatus =
      status === 'All progress' || (status === 'Completed' ? complete : !complete);
    const searchable = [row.name, row.email, row.studentPhone, row.parentName, row.parentEmail];
    return (
      matchesStatus &&
      searchable.some((value) =>
        String(value || '')
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
    );
  });
  const pagination = useTablePagination(filtered, 10, `${query}|${status}`);

  return (
    <>
      <MetricCards className="onboarding-metrics" items={[
        { label: 'Started', value: rows.length, icon: ClipboardList, tone: 'blue' },
        { label: 'Completed', value: rows.filter((row) => row.setupCompletedAt).length, icon: CircleCheck, tone: 'green' },
        { label: 'In progress', value: rows.filter((row) => !row.setupCompletedAt).length, icon: Clock3, tone: 'gold' },
      ]} />

      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>Student onboarding</h2>
            <p>Review each learner’s saved answers to the published question journey.</p>
          </div>
          <span className="badge onboard">{rows.length} students</span>
        </div>
        <div className="table-tools onboarding-tools">
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Search onboarding records"
              placeholder="Search student or parent…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select
            aria-label="Filter onboarding progress"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option>All progress</option>
            <option>In progress</option>
            <option>Completed</option>
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Parent / guardian</th>
                <th>Started</th>
                <th>Responses</th>
                <th>Progress</th>
                <th>Assigned CRO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pagination.rows.map((row, index) => (
                <tr
                  key={row._id}
                  className="onboarding-clickable-row"
                  tabIndex={0}
                  onClick={() => onSelect(row)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(row);
                    }
                  }}
                >
                  <td>
                    <div className="student">
                      <div className={`person p${index % 5}`}>
                        {(row.name || 'Student')
                          .split(' ')
                          .map((part) => part[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                      <div>
                        <b>{row.name || 'Student'}</b>
                        <small>{row.email || row.studentPhone || 'Contact not provided'}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <b>{row.parentName || '—'}</b>
                    <small className="onboarding-contact">
                      {row.parentEmail || row.parentPhone || ''}
                    </small>
                  </td>
                  <td>{formatDate(row.firstLoginAt || row.updatedAt)}</td>
                  <td>{row.responseCount}</td>
                  <td>
                    <span className={'badge ' + (row.setupCompletedAt ? 'active-b' : 'onboard')}>
                      {row.setupCompletedAt ? 'Completed' : 'In progress'}
                    </span>
                  </td>
                  <td>{row.cro || 'Unassigned'}</td>
                  <td aria-label="Open details">›</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <EmptyState
              title={rows.length ? 'No matching onboarding records' : 'No onboarding responses yet'}
            >
              {rows.length
                ? 'Try changing the search or progress filter.'
                : 'Student records will appear here after their first login and response.'}
            </EmptyState>
          )}
        </div>
        <TablePagination pagination={pagination} itemLabel="students" />
      </section>
    </>
  );
}

export function OnboardingDetailPage({ record, onBack }) {
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    staffFetch(`/api/admin/onboarding/${encodeURIComponent(record?._id || '')}`)
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Could not load onboarding responses.');
        if (active) setData(result);
      })
      .catch((reason) => active && setError(reason.message));
    return () => {
      active = false;
    };
  }, [record?._id]);

  if (!record)
    return <EmptyState title="Choose a student">Select an onboarding record to review.</EmptyState>;
  const student = data?.student || record;
  return (
    <>
      <button className="text-link onboarding-back" onClick={onBack}>
        <ArrowLeft size={16} /> Back to onboarding
      </button>
      <section className="card onboarding-profile-card">
        <div className="onboarding-profile-icon">
          <ClipboardList size={22} />
        </div>
        <div className="onboarding-profile-copy">
          <h2>{student.name || 'Student'}</h2>
          <p>{student.email || student.studentPhone || 'Student contact not provided'}</p>
        </div>
        <span className={'badge ' + (student.setupCompletedAt ? 'active-b' : 'onboard')}>
          {student.setupCompletedAt ? 'Completed' : 'In progress'}
        </span>
      </section>

      <div className="workspace-grid onboarding-detail-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Question journey responses</h2>
              <p>
                {data?.flow?.name || 'Published student onboarding'}
                {data?.flow?.version ? ` · Version ${data.flow.version}` : ''}
              </p>
            </div>
            <span className="badge onboard">{data?.responses?.length || 0} responses</span>
          </div>
          {error ? (
            <p className="form-error">{error}</p>
          ) : !data ? (
            <p className="muted">Loading saved responses…</p>
          ) : null}
          {data?.responses?.length ? (
            <div className="onboarding-response-list">
              {data.responses.map((response, index) => (
                <article className="onboarding-response" key={`${response.nodeId}-${index}`}>
                  <div className="onboarding-response-index">{index + 1}</div>
                  <div className="onboarding-response-content">
                    <div className="onboarding-response-meta">
                      <span>{response.questionId || response.nodeId}</span>
                      <time>{formatDate(response.answeredAt, true)}</time>
                    </div>
                    <h3>{response.title || 'Onboarding question'}</h3>
                    {response.description && <p>{response.description}</p>}
                    <div className="onboarding-answer-list">
                      {(response.answerLabels || []).map((answer, answerIndex) => (
                        <span key={`${answer}-${answerIndex}`}>{String(answer)}</span>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : data ? (
            <EmptyState title="No answers recorded">
              This student has opened the app but has not submitted an onboarding response yet.
            </EmptyState>
          ) : null}
        </section>
        <section className="card onboarding-contact-card">
          <h2>Family &amp; pipeline</h2>
          <dl>
            <div>
              <dt>Parent / guardian</dt>
              <dd>{student.parentName || '—'}</dd>
            </div>
            <div>
              <dt>Parent email</dt>
              <dd>{student.parentEmail || '—'}</dd>
            </div>
            <div>
              <dt>Parent mobile</dt>
              <dd>{student.parentPhone || '—'}</dd>
            </div>
            <div>
              <dt>Student mobile</dt>
              <dd>{student.studentPhone || '—'}</dd>
            </div>
            <div>
              <dt>Assigned CRO</dt>
              <dd>{student.cro || 'Unassigned'}</dd>
            </div>
            <div>
              <dt>Stage</dt>
              <dd>{student.stage || '—'}</dd>
            </div>
            <div>
              <dt>First login</dt>
              <dd>{formatDate(student.firstLoginAt, true)}</dd>
            </div>
            <div>
              <dt>Completed</dt>
              <dd>{formatDate(student.setupCompletedAt, true)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
