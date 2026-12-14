/**
 * Cromanagement Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { staffFetch } from '../auth.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
import { ToastContext } from '../components/ToastContext.jsx';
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
  const showToast = React.useContext(ToastContext);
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
    try {
      const response = await staffFetch(`/api/admin/cros/${encodeURIComponent(cro._id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Unable to update CRO.');
      }
      await refresh();
      const changedStatus = Object.hasOwn(update, 'status');
      showToast(changedStatus ? 'CRO status updated' : 'Auto-assignment updated', changedStatus
        ? `${cro.name} is now ${update.status.toLowerCase()}.`
        : `Auto-assignment is ${update.autoAssignment ? 'on' : 'off'} for ${cro.name}.`);
    } catch (error) {
      setError(error.message);
      showToast('Could not update CRO', error.message, 'error');
    }
  };
  return (
    <div className="cro-management">
      <MetricCards className="cro-management-metrics" items={[
        { label: 'Total CROs', value: stats.total, icon: UsersRound, tone: 'blue' },
        { label: 'Active CROs', value: stats.active, icon: CheckCircle2, tone: 'green' },
        { label: 'Assigned students', value: stats.assigned, icon: GraduationCap, tone: 'gold' },
        { label: 'Open escalations', value: stats.escalations, icon: TriangleAlert, tone: 'rose' },
      ]} />
      <section className="card cro-list-card">
        {error && <p className="form-error">{error}</p>}
        <TableSectionHeader
          title="CRO directory"
          description="Manage customer relations officers and their student assignments."
          meta={<span className="badge onboard">{filtered.length} CROs</span>}
          search={<label className="cro-search">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email..."
            />
          </label>}
          filters={<>
          <label className="table-filter">
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option>All statuses</option>
              <option>Active</option>
              <option>Invited</option>
              <option>Inactive</option>
            </select>
          </label>
          <label className="table-filter">
            Availability
            <select value={availability} onChange={(e) => setAvailability(e.target.value)}>
              <option>All availability</option>
              <option>Available</option>
              <option>At capacity</option>
            </select>
          </label>
          </>}
        />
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
