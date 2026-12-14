/**
 * Croprofile Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { staffFetch } from '../auth.jsx';
import {
  TriangleAlert,
  Search,
  ChevronDown,
  Activity,
  RefreshCw,
  Pencil,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
export function CROProfilePage({ cro: initialCro, onBack, onSelectStudent }) {
  const [tab, setTab] = React.useState('Assigned students');
  const [profile, setProfile] = React.useState(initialCro);
  const [directory, setDirectory] = React.useState([]);
  const [selectedIds, setSelectedIds] = React.useState([]);
  const [showReassign, setShowReassign] = React.useState(false);
  const [targetCroId, setTargetCroId] = React.useState('');
  const [showEdit, setShowEdit] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [studentQuery, setStudentQuery] = React.useState('');
  const [stageFilter, setStageFilter] = React.useState('All stages');
  const [studentPage, setStudentPage] = React.useState(0);
  const name = profile?.name || '';
  const allStudents = profile?.students || [];
  const stages = [...new Set(allStudents.map((student) => student.stage).filter(Boolean))].sort();
  const filteredStudents = allStudents.filter(
    (student) =>
      `${student.name} ${student.parentName || ''}`
        .toLowerCase()
        .includes(studentQuery.toLowerCase()) &&
      (stageFilter === 'All stages' || student.stage === stageFilter),
  );
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / 5));
  const visibleStudents = filteredStudents.slice(studentPage * 5, studentPage * 5 + 5);
  const refresh = React.useCallback(async () => {
    if (!initialCro?._id) return;
    const [profileResponse, directoryResponse] = await Promise.all([
      staffFetch(`/api/admin/cros/${encodeURIComponent(initialCro._id)}`),
      staffFetch('/api/admin/cros'),
    ]);
    if (!profileResponse.ok || !directoryResponse.ok)
      throw new Error('Unable to load CRO profile.');
    const [nextProfile, nextDirectory] = await Promise.all([
      profileResponse.json(),
      directoryResponse.json(),
    ]);
    setProfile(nextProfile);
    setDirectory(
      nextDirectory.cros.filter((item) => item._id !== initialCro._id && item.status === 'Active'),
    );
  }, [initialCro]);
  React.useEffect(() => {
    refresh().catch((loadError) => setError(loadError.message));
  }, [refresh]);
  const toggleAuto = async () => {
    const response = await staffFetch(`/api/admin/cros/${encodeURIComponent(profile._id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ autoAssignment: profile.autoAssignment === false }),
    });
    if (!response.ok) return setError('Unable to update auto-assignment.');
    const updated = await response.json();
    setProfile((current) => ({ ...current, ...updated }));
  };
  const reassign = async () => {
    const response = await staffFetch(
      `/api/admin/cros/${encodeURIComponent(profile._id)}/reassign`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentIds: selectedIds, targetCroId: targetCroId || undefined }),
      },
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return setError(result.error || 'Unable to reassign students.');
    setSelectedIds([]);
    setShowReassign(false);
    await refresh();
  };
  const editCro = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const response = await staffFetch(`/api/admin/cros/${encodeURIComponent(profile._id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.get('name'),
        email: form.get('email'),
        capacity: form.get('capacity'),
        status: form.get('status'),
      }),
    });
    const result = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) return setError(result.error || 'Unable to save CRO details.');
    setProfile((current) => ({ ...current, ...result }));
    setShowEdit(false);
    await refresh();
  };
  if (!profile) return null;
  return (
    <div className="cro-profile-page">
      <button className="text-link cro-back" onClick={onBack}>
        <ChevronLeft size={16} /> Back to CROs
      </button>
      <section className="card cro-profile-summary">
        {error && <p className="form-error">{error}</p>}
        <div className="cro-profile-top">
          <div className="cro-profile-avatar">
            {name
              .split(' ')
              .map((x) => x[0])
              .join('')}
          </div>
          <div className="cro-profile-identity">
            <h2>
              {name}
              <span className="cro-status active">
                <i />
                Active
              </span>
            </h2>
            <p>{profile.email}</p>
          </div>
          <button className="filter" onClick={() => setShowEdit(true)}>
            <Pencil size={16} /> Edit CRO
          </button>
          <button className="grant" onClick={() => setShowReassign((open) => !open)}>
            Reassign students
          </button>
        </div>
        <div className="cro-profile-metrics">
          <div>
            <Activity />
            <span>
              <b>Workload</b>
              <small>
                {profile.assigned || 0} of {profile.capacity || 40} students
              </small>
            </span>
            <i className="cro-meter">
              <b
                style={{
                  width: `${Math.min(100, ((profile.assigned || 0) / (profile.capacity || 40)) * 100)}%`,
                }}
              />
            </i>
            <strong>
              {Math.round(((profile.assigned || 0) / (profile.capacity || 40)) * 100)}%
            </strong>
          </div>
          <div>
            <RefreshCw />
            <b>Auto-assignment</b>
            <button
              className={'cro-toggle ' + (profile.autoAssignment !== false ? 'on' : '')}
              onClick={toggleAuto}
            >
              <i />
            </button>
            <span>{profile.autoAssignment !== false ? 'On' : 'Off'}</span>
          </div>
          <div>
            <TriangleAlert />
            <b>Open escalations</b>
            <strong className="escalation-pill">{profile.escalations || 0}</strong>
          </div>
        </div>
      </section>
      <section className="card cro-students-card">
        {showReassign && (
          <div className="cro-filter-row">
            <label>
              Move selected students to{' '}
              <select
                aria-label="Reassign target CRO"
                value={targetCroId}
                onChange={(event) => setTargetCroId(event.target.value)}
              >
                <option value="">Unassigned</option>
                {directory.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="grant" disabled={!selectedIds.length} onClick={reassign}>
              Apply reassignment ({selectedIds.length})
            </button>
          </div>
        )}
        <div className="cro-tabs">
          {['Assigned students', 'Escalations', 'Activity'].map((x, i) => (
            <button className={tab === x ? 'active' : ''} key={x} onClick={() => setTab(x)}>
              {x}
              {i === 0
                ? ` (${profile.assigned || 0})`
                : i === 1
                  ? ` (${profile.escalations || 0})`
                  : ''}
            </button>
          ))}
        </div>
        {tab === 'Assigned students' ? (
          <>
            <div className="cro-filter-row">
              <label className="cro-search">
                <Search />
                <input
                  placeholder="Search students..."
                  value={studentQuery}
                  onChange={(event) => {
                    setStudentQuery(event.target.value);
                    setStudentPage(0);
                  }}
                />
              </label>
              <span>Stage</span>
              <label className="cro-select">
                <select
                  value={stageFilter}
                  onChange={(event) => {
                    setStageFilter(event.target.value);
                    setStudentPage(0);
                  }}
                >
                  <option>All stages</option>
                  {stages.map((stage) => (
                    <option key={stage}>{stage}</option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            </div>
            <div className="cro-table-wrap">
              <table className="cro-assigned-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Select all students"
                        checked={
                          visibleStudents.length > 0 &&
                          visibleStudents.every((student) =>
                            selectedIds.includes(String(student._id)),
                          )
                        }
                        onChange={(event) =>
                          setSelectedIds(
                            event.target.checked
                              ? [
                                  ...new Set([
                                    ...selectedIds,
                                    ...visibleStudents.map((student) => String(student._id)),
                                  ]),
                                ]
                              : selectedIds.filter(
                                  (id) =>
                                    !visibleStudents.some((student) => String(student._id) === id),
                                ),
                          )
                        }
                      />
                    </th>
                    <th>Student name ↕</th>
                    <th>Stage</th>
                    <th>Time in stage</th>
                    <th>Next action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStudents.map((student, i) => (
                    <tr key={student._id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${student.name}`}
                          checked={selectedIds.includes(String(student._id))}
                          onChange={(event) =>
                            setSelectedIds((ids) =>
                              event.target.checked
                                ? [...ids, String(student._id)]
                                : ids.filter((id) => id !== String(student._id)),
                            )
                          }
                        />
                      </td>
                      <td>
                        <b>{student.name}</b>
                      </td>
                      <td>
                        <span className={'stage-chip stage-' + i}>{student.stage}</span>
                      </td>
                      <td>
                        {Math.max(
                          0,
                          Math.floor(
                            (Date.now() -
                              new Date(
                                student.updatedAt || student.createdAt || Date.now(),
                              ).getTime()) /
                              86400000,
                          ),
                        )}{' '}
                        days
                      </td>
                      <td>{student.nextAction || 'Review onboarding progress'}</td>
                    </tr>
                  ))}
                  {!visibleStudents.length && (
                    <tr>
                      <td colSpan="5">
                        {allStudents.length
                          ? 'No students match these filters.'
                          : 'No students assigned to this CRO.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="cro-pagination">
              <span>
                Showing {filteredStudents.length ? studentPage * 5 + 1 : 0}–
                {Math.min((studentPage + 1) * 5, filteredStudents.length)} of{' '}
                {filteredStudents.length} students
              </span>
              <div>
                <button
                  disabled={studentPage === 0}
                  onClick={() => setStudentPage((page) => Math.max(0, page - 1))}
                >
                  <ChevronLeft /> Previous
                </button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                  <button
                    className={n === studentPage + 1 ? 'active' : ''}
                    key={n}
                    onClick={() => setStudentPage(n - 1)}
                  >
                    {n}
                  </button>
                ))}
                <button
                  disabled={studentPage >= pageCount - 1}
                  onClick={() => setStudentPage((page) => Math.min(pageCount - 1, page + 1))}
                >
                  Next <ChevronRight />
                </button>
              </div>
            </div>
          </>
        ) : tab === 'Escalations' ? (
          <div className="cro-tab-content">
            <h3>Open escalations ({profile.escalationRows?.length || 0})</h3>
            <p>Items requiring this CRO’s attention.</p>
            {(profile.escalationRows || []).map((item) => (
              <div className="cro-activity-row" key={item.id}>
                <TriangleAlert />
                <div>
                  <b>{item.title}</b>
                  <span>
                    {item.studentName} · {item.detail}
                  </span>
                </div>
                <button className="filter" onClick={() => onSelectStudent?.(item.studentName)}>
                  Review
                </button>
              </div>
            ))}
            {!profile.escalationRows?.length && <p>No open escalations for this CRO.</p>}
          </div>
        ) : (
          <div className="cro-tab-content">
            <h3>Recent activity</h3>
            <p>Latest updates for {name}.</p>
            {(profile.activity || []).map((item) => (
              <div className="cro-activity-row" key={item.id}>
                <Activity />
                <div>
                  <b>{item.title}</b>
                  <span>
                    {item.studentName} · {item.detail} ·{' '}
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : ''}
                  </span>
                </div>
              </div>
            ))}
            {!profile.activity?.length && <p>No notification activity for this CRO yet.</p>}
          </div>
        )}
      </section>
      {showEdit && (
        <div className="overlay" onClick={() => setShowEdit(false)}>
          <form
            className="modal cro-invite-modal"
            onSubmit={editCro}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h2>Edit CRO</h2>
                <p>Update account and assignment capacity.</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setShowEdit(false)}>
                ×
              </button>
            </div>
            <label>
              Full name
              <input name="name" defaultValue={profile.name} required />
            </label>
            <label>
              Work email
              <input name="email" type="email" defaultValue={profile.email} required />
            </label>
            <label>
              Student capacity
              <input
                name="capacity"
                type="number"
                min="1"
                max="500"
                defaultValue={profile.capacity || 40}
                required
              />
            </label>
            <label>
              Status
              <select name="status" defaultValue={profile.status}>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>
            <div className="cro-modal-actions">
              <button type="button" className="filter" onClick={() => setShowEdit(false)}>
                Cancel
              </button>
              <button className="grant" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
