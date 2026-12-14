/**
 * Cromanagement Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { staffFetch } from '../auth.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import {
  CheckCircle2,
  TriangleAlert,
  UsersRound,
  GraduationCap,
  Search,
  ChevronDown,
  MoreHorizontal,
} from 'lucide-react';
export function CROManagementPage({ onSelect, onInvite, revision }) {
  // CRO roster and workload counts are refreshed from the staff API, not local sample data.
  const [rows, setRows] = React.useState([]),
    [stats, setStats] = React.useState({ total: 0, active: 0, assigned: 0, escalations: 0 }),
    [error, setError] = React.useState(''),
    [query, setQuery] = React.useState(''),
    [status, setStatus] = React.useState('All statuses'),
    [availability, setAvailability] = React.useState('All availability');
  const filtered = rows.filter(
    (x) =>
      (x.name + ' ' + x.email).toLowerCase().includes(query.toLowerCase()) &&
      (status === 'All statuses' || x.status === status) &&
      (availability === 'All availability' ||
        (availability === 'Available' ? x.assigned < x.capacity : x.assigned >= x.capacity)),
  );
  const pagination = useTablePagination(filtered, 10, `${query}|${status}|${availability}`);
  const refresh = React.useCallback(async () => {
    // Keep list rows and summary cards based on the same roster response.
    const response = await staffFetch('/api/admin/cros');
    if (!response.ok) throw new Error('Unable to load CRO directory.');
    const result = await response.json();
    setRows(result.cros || []);
    setStats(result.stats || { total: 0, active: 0, assigned: 0, escalations: 0 });
  }, [revision]);
  React.useEffect(() => {
    refresh().catch((loadError) => setError(loadError.message));
  }, [refresh]);
  const updateCro = async (cro, update) => {
    // Save status and assignment settings through the API before refreshing the visible roster.
    const response = await staffFetch(`/api/admin/cros/${encodeURIComponent(cro._id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      setError(result.error || 'Unable to update CRO.');
      return;
    }
    await refresh();
  };
  return (
    <div className="cro-management">
      <div className="cro-stats">
        <div>
          <UsersRound />
          <span>Total CROs</span>
          <b>{stats.total}</b>
        </div>
        <div>
          <CheckCircle2 />
          <span>Active CROs</span>
          <b>{stats.active}</b>
        </div>
        <div>
          <GraduationCap />
          <span>Assigned students</span>
          <b>{stats.assigned}</b>
        </div>
        <div>
          <TriangleAlert />
          <span>Open escalations</span>
          <b>{stats.escalations}</b>
        </div>
      </div>
      <section className="card cro-list-card">
        {error && <p className="form-error">{error}</p>}
        <div className="cro-tools">
          <label className="cro-search">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email..."
            />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option>All statuses</option>
              <option>Active</option>
              <option>Invited</option>
              <option>Inactive</option>
            </select>
            <ChevronDown />
          </label>
          <label>
            Availability
            <select value={availability} onChange={(e) => setAvailability(e.target.value)}>
              <option>All availability</option>
              <option>Available</option>
              <option>At capacity</option>
            </select>
            <ChevronDown />
          </label>
        </div>
        <div className="cro-table-wrap">
          <table className="cro-table">
            <thead>
              <tr>
                <th>CRO</th>
                <th>Status</th>
                <th>Workload</th>
                <th>Open escalations</th>
                <th>Auto-assign</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pagination.rows.map((x, index) => (
                <tr key={x._id}>
                  <td>
                    <button className="cro-person" onClick={() => onSelect(x)}>
                      <i
                        className={
                          ['rose', 'blue', 'gold', 'lilac', 'mint'][
                            (pagination.page * pagination.pageSize + index) % 5
                          ]
                        }
                      >
                        {x.name
                          .split(' ')
                          .map((part) => part[0])
                          .join('')}
                      </i>
                      <span>
                        <b>{x.name}</b>
                        <small>{x.email}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <span className={'cro-status ' + x.status.toLowerCase()}>
                      <i />
                      {x.status}
                    </span>
                  </td>
                  <td>
                    <div className="cro-workload">
                      <i>
                        <b
                          style={{
                            width: `${x.capacity ? Math.min(100, ((x.assigned ?? 0) / x.capacity) * 100) : 0}%`,
                          }}
                        />
                      </i>
                      <span>
                        {x.assigned ?? 0}/{x.capacity ?? '—'}
                      </span>
                    </div>
                  </td>
                  <td className="cro-escalations">{x.escalations}</td>
                  <td>
                    <button
                      className={'cro-toggle ' + (x.autoAssignment ? 'on' : '')}
                      onClick={() => updateCro(x, { autoAssignment: !x.autoAssignment })}
                      aria-label={`Toggle auto-assign for ${x.name}`}
                    >
                      <i />
                    </button>
                    <span>{x.autoAssignment ? 'On' : 'Off'}</span>
                  </td>
                  <td>
                    <button
                      className="more"
                      aria-label={`${x.status === 'Active' ? 'Deactivate' : 'Activate'} ${x.name}`}
                      onClick={() =>
                        updateCro(x, { status: x.status === 'Active' ? 'Inactive' : 'Active' })
                      }
                    >
                      <MoreHorizontal />
                    </button>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} className="muted">
                    No CROs match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination pagination={pagination} itemLabel="CROs" />
      </section>
    </div>
  );
}
