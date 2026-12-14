/**
 * Parents Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { EmptyState } from '../components/EmptyState.jsx';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';
import {
  House,
  UsersRound,
  UserRound,
  ChartNoAxesColumnIncreasing,
  TriangleAlert,
  Bell,
  Settings,
  HelpCircle,
  Layers,
  PlaySquare,
  Plus,
  Search,
  MoreHorizontal,
  ArrowUpRight,
  Mail,
  MessageCircle,
  Smartphone,
  Pause,
  Play,
  SlidersHorizontal,
  CalendarClock,
  RefreshCw,
  X,
  GraduationCap,
  UserCheck,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

export default function ParentsPage(props) {
  // Parent rows include linked students; CRO sessions receive only their assigned families.
  const {
    staff,
    onLogout,
    page,
    setPage,
    services,
    setServices,
    modal,
    setModal,
    croModal,
    setCroModal,
    croSelected,
    setCroSelected,
    q,
    setQ,
    selected,
    setSelected,
    records,
    setRecords,
    notifications,
    setNotifications,
    parents,
    setParents,
    croOverview,
    setCroOverview,
    automation,
    setAutomation,
    settingsSaving,
    setSettingsSaving,
    settingsMessage,
    setSettingsMessage,
    simulator,
    setSimulator,
    simulatorBusy,
    setSimulatorBusy,
    trialSubmitting,
    setTrialSubmitting,
    trialRequestRef,
    trialSubmittingRef,
    visible,
    visibleMenu,
    openTrial,
    closeTrial,
    simulatorAction,
    saveAutomation,
    toggle,
    createTrial,
  } = props;
  const [croFilter, setCroFilter] = React.useState('All CROs');
  const [expandedParents, setExpandedParents] = React.useState(() => new Set());
  const filteredParents = parents.filter((parent) =>
    (croFilter === 'All CROs' || (parent.cro || 'Unassigned') === croFilter) &&
    [parent.name, parent.email, parent.phone].some((value) =>
      String(value || '').toLowerCase().includes(q.toLowerCase()),
    ),
  );
  const parentCros = [...new Set(parents.map((parent) => parent.cro || 'Unassigned'))].sort();
  const pagination = useTablePagination(filteredParents, 10, `${q}|${croFilter}`);
  const linkedStudents = parents.reduce((total, parent) => total + (parent.students?.length || 0), 0);
  const familiesWithStudents = parents.filter((parent) => parent.students?.length).length;
  const unassignedFamilies = parents.filter((parent) => !parent.cro || parent.cro === 'Unassigned').length;
  return (
    <>
    <MetricCards items={[
      { label: 'Parent families', value: parents.length, icon: UsersRound, tone: 'gold' },
      { label: 'Linked students', value: linkedStudents, icon: GraduationCap, tone: 'blue' },
      { label: 'Families with students', value: familiesWithStudents, icon: UserCheck, tone: 'green' },
      { label: 'Unassigned CRO', value: unassignedFamilies, icon: TriangleAlert, tone: 'rose' },
    ]} />
    <section className="card recent">
      <TableSectionHeader
        title="Parent directory"
        description="Parents and guardians connected to student onboarding records."
        meta={<span className="badge onboard">{filteredParents.length} families</span>}
        search={<label className="search">
          <Search size={16} />
          <input
            placeholder="Search parents by name, email or mobile…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>}
        filters={<select aria-label="Filter parents by CRO" value={croFilter} onChange={(event) => setCroFilter(event.target.value)}>
          <option>All CROs</option>
          {parentCros.map((cro) => <option key={cro}>{cro}</option>)}
        </select>}
      />
      <div className="table-wrap">
        <table className="parent-directory-table">
          <thead>
            <tr>
              <th>Parent / guardian</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>Assigned CRO</th>
              <th>Students &amp; stage</th>
            </tr>
          </thead>
          <tbody>
            {pagination.rows.map((parent) => (
                <tr key={parent._id} className={expandedParents.has(parent._id) ? 'parent-row-expanded' : ''}>
                  <td>
                    <b>{parent.name || 'Unnamed parent'}</b>
                  </td>
                  <td>{parent.email || '—'}</td>
                  <td>{parent.phone || '—'}</td>
                  <td>{parent.cro || 'Unassigned'}</td>
                  <td>
                    {parent.students?.length ? (
                      <div className="parent-student-list">
                        {(parent.students.length > 1 && !expandedParents.has(parent._id)
                          ? parent.students.slice(0, 1)
                          : parent.students).map((student) => (
                          <div className="parent-student-item" key={student.id}>
                            <b>{student.name || 'Student'}</b>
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
                          </div>
                        ))}
                        {parent.students.length > 1 && !expandedParents.has(parent._id) && (
                          <div className="parent-student-more-line">
                            <span className="parent-student-more">+{parent.students.length - 1} more students</span>
                            <button
                              className="parent-student-expander"
                              type="button"
                              aria-label={`Expand students for ${parent.name || 'parent'}`}
                              aria-expanded="false"
                              onClick={() => setExpandedParents((current) => new Set(current).add(parent._id))}
                            >
                              <ChevronRight size={15} />
                            </button>
                          </div>
                        )}
                        {parent.students.length > 1 && expandedParents.has(parent._id) && (
                          <button
                            className="parent-student-collapse"
                            type="button"
                            aria-label={`Collapse students for ${parent.name || 'parent'}`}
                            aria-expanded="true"
                            onClick={() => setExpandedParents((current) => {
                              const next = new Set(current);
                              next.delete(parent._id);
                              return next;
                            })}
                          >
                            <ChevronDown size={13} /> Show fewer
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="parent-no-students">No linked students</span>
                    )}
                  </td>
                </tr>
            ))}
            {!filteredParents.length && parents.length > 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No families match this search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {!parents.length && (
          <EmptyState title="No parent records yet">
            Successful payments and Admin trials will appear here.
          </EmptyState>
        )}
      </div>
      <TablePagination pagination={pagination} itemLabel="families" />
    </section>
    </>
  );
}
