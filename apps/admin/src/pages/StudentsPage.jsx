/**
 * Students Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { Search, ChevronDown, UsersRound, PlaySquare, Activity, TriangleAlert } from 'lucide-react';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
export function StudentsPage({ onSelect, isCro = false }) {
  // CRO and Admin use the same table but request different server-enforced scopes.
  const [students, setStudents] = React.useState([]),
    [query, setQuery] = React.useState(''),
    [stage, setStage] = React.useState('All stages');
  React.useEffect(() => {
    let active = true;
    const refresh = () =>
      staffFetch(isCro ? '/api/cro/students' : '/api/admin/students')
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => {
          if (active) setStudents(rows);
        })
        .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isCro]);
  const filtered = students.filter(
    (s) =>
      (stage === 'All stages' || s.stage === stage) &&
      [s.name, s.parentName, s.parentEmail, s.parentPhone].some((v) =>
        String(v || '')
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
  );
  const active = students.filter((s) => s.stage === 'Active').length,
    onboarding = students.length - active;
  const pagination = useTablePagination(filtered, 10, `${query}|${stage}`);
  const dateValue = (s) => s.lastActivityAt || s.updatedAt || s.createdAt;
  const stageDuration = (s) => {
    // Show time in the current stage, falling back to the best available activity timestamp.
    const start = s.stageEnteredAt || dateValue(s);
    if (!start) return '—';
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(start).getTime()) / 60000));
    if (minutes < 60) return `${minutes}m`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`;
  };
  return (
    <>
      <MetricCards items={[
        { label: 'All students', value: students.length, icon: UsersRound, tone: 'gold' },
        { label: 'Onboarding', value: onboarding, icon: PlaySquare, tone: 'rose' },
        { label: 'Active', value: active, icon: Activity, tone: 'green' },
        { label: 'Needs attention', value: students.filter((s) => s.stage === 'Needs attention').length, icon: TriangleAlert, tone: 'rose' },
      ]} />
      <section className="card recent">
        <TableSectionHeader
          title="Student pipeline"
          description="Current stage and time since last activity."
          meta={<span className="badge onboard">{filtered.length} students</span>}
          search={<label className="search">
              <Search size={16} />
              <input
                placeholder="Search students or parent contacts…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>}
          filters={<label className="cro-select">
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option>All stages</option>
              {[...new Set(students.map((s) => s.stage).filter(Boolean))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <ChevronDown />
          </label>}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Stage</th>
                <th>Assigned CRO</th>
                <th>Last activity</th>
                <th>Time in stage</th>
                <th>Next action</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pagination.rows.map((student, i) => (
                <tr key={student._id} onClick={() => onSelect(student)}>
                  <td>
                    <div className="student">
                      <div className={`person p${i % 5}`}>
                        {(student.name || 'Student')
                          .split(' ')
                          .map((x) => x[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                      <div>
                        <b>{student.name || 'New student'}</b>
                        <small>
                          {student.parentName || 'Parent'} ·{' '}
                          {student.parentEmail || student.parentPhone || ''}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      className={
                        'badge ' +
                        (student.stage === 'Active'
                          ? 'active-b'
                          : student.stage === 'Needs attention'
                            ? 'attention'
                            : 'onboard')
                      }
                    >
                      {student.stage}
                    </span>
                  </td>
                  <td>{student.cro || 'Unassigned'}</td>
                  <td>
                    {dateValue(student)
                      ? new Date(dateValue(student)).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })
                      : '—'}
                  </td>
                  <td>{stageDuration(student)}</td>
                  <td>
                    {student.stage === 'Parent onboarding'
                      ? 'Complete parent setup'
                      : student.stage === 'Student details'
                        ? 'Complete student details'
                        : student.stage === 'App install'
                          ? 'Install the Alcovia app'
                          : student.stage === 'Active'
                            ? 'Review progress'
                            : 'Review record'}
                  </td>
                  <td>›</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="muted">
              {students.length ? 'No students match this search.' : 'No student records yet.'}
            </p>
          )}
        </div>
        <TablePagination pagination={pagination} itemLabel="students" />
      </section>
    </>
  );
}
