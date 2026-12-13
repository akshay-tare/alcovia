import React from 'react';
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
} from 'lucide-react';

export default function ParentsPage(props) {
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
  return (
    <section className="card recent">
      <div className="card-head">
        <div>
          <h2>Parent directory</h2>
          <p>Parents and guardians connected to student onboarding records.</p>
        </div>
        <span className="badge onboard">{parents.length} families</span>
      </div>
      <div className="table-tools">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search parents by name, email or mobile…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Parent / guardian</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>Assigned CRO</th>
              <th>Students</th>
              <th>Onboarding stage</th>
            </tr>
          </thead>
          <tbody>
            {parents
              .filter((p) =>
                [p.name, p.email, p.phone].some((value) =>
                  String(value || '')
                    .toLowerCase()
                    .includes(q.toLowerCase()),
                ),
              )
              .map((parent) => (
                <tr key={parent._id}>
                  <td>
                    <b>{parent.name || 'Unnamed parent'}</b>
                  </td>
                  <td>{parent.email || '—'}</td>
                  <td>{parent.phone || '—'}</td>
                  <td>{parent.cro || 'Unassigned'}</td>
                  <td>
                    {parent.students?.map((student) => (
                      <div key={student.id}>
                        <b>{student.name || 'Student'}</b>
                      </div>
                    ))}
                  </td>
                  <td>
                    {parent.students?.map((student) => (
                      <div key={student.id}>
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
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {!parents.length && (
          <p className="muted">
            No parent records yet. Successful payments and admin trials will appear here.
          </p>
        )}
      </div>
    </section>
  );
}
