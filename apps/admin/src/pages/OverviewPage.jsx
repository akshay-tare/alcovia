/**
 * Overview Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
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

export default function OverviewPage(props) {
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
    overview,
    visibleMenu,
    openTrial,
    closeTrial,
    simulatorAction,
    saveAutomation,
    toggle,
    createTrial,
    pageProps,
  } = props;
  const stageColors = ['#d0a215', '#9b1f42', '#07394d', '#cbd8e1', '#8da2b3'];
  const stages = overview?.stages || [];
  const total = stages.reduce((sum, stage) => sum + Number(stage.count || 0), 0);
  let stageCursor = 0;
  const donutBackground = total
    ? `conic-gradient(${stages
        .filter((stage) => Number(stage.count || 0) > 0)
        .map((stage) => {
          const start = stageCursor;
          stageCursor += (Number(stage.count) / total) * 100;
          return `${stageColors[stages.indexOf(stage) % stageColors.length]} ${start}% ${stageCursor}%`;
        })
        .join(', ')})`
    : '#e6edf1';
  const activity = overview?.activity || [];
  const overviewPagination = useTablePagination(visible, 10, q);
  const chartMaximum = Math.max(
    1,
    ...activity.flatMap((week) => [Number(week.logins || 0), Number(week.completions || 0)]),
  );
  const chartPoint = (value, index) => {
    const x = activity.length < 2 ? 350 : 5 + (index * 680) / (activity.length - 1);
    const y = 178 - (Number(value || 0) / chartMaximum) * 145;
    return [x, y];
  };
  const chartLine = (key) =>
    activity.map((week, index) => chartPoint(week[key], index).join(',')).join(' ');
  const chartArea = (key) => {
    if (!activity.length) return '';
    const points = activity.map((week, index) => chartPoint(week[key], index));
    return `M${points.map(([x, y]) => `${x} ${y}`).join(' L')} L685 178 L5 178Z`;
  };
  const chartScale = [1, 0.75, 0.5, 0.25, 0].map((ratio) => Math.round(chartMaximum * ratio));
  return (
    <>
      <div className="stats">
        <div className="stat">
          <span className="stat-icon gold">
            <UsersRound />
          </span>
          <div>
            <b>{overview?.students ?? '—'}</b>
            <small>Students</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
        <div className="stat">
          <span className="stat-icon rose">
            <PlaySquare />
          </span>
          <div>
            <b>{overview?.onboardingStudents ?? '—'}</b>
            <small>Onboarding</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
        <div className="stat">
          <span className="stat-icon gold">
            <ChartNoAxesColumnIncreasing />
          </span>
          <div>
            <b>{overview?.activeStudents ?? '—'}</b>
            <small>Active</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
        <div className="stat">
          <span className="stat-icon rose">
            <TriangleAlert />
          </span>
          <div>
            <b>{overview?.attention ?? '—'}</b>
            <small>Needs attention</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
      </div>
      <div className="analytics">
        <section className="card activity">
          <div className="card-head">
            <div>
              <h2>Weekly Activity</h2>
              <p>Student activity over the last 8 weeks</p>
            </div>
            <div className="legend">
              <span>
                <i className="dot yellow" />
                First logins
              </span>
              <span>
                <i className="dot navy" />
                Study logs
              </span>
            </div>
          </div>
          <div className="chart">
            <div className="y-labels">
              {chartScale.map((value, index) => (
                <span key={`${value}-${index}`}>{value}</span>
              ))}
            </div>
            <svg viewBox="0 0 700 205" preserveAspectRatio="none">
              <defs>
                <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#d2a510" stopOpacity=".22" />
                  <stop offset="1" stopColor="#d2a510" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[10, 52, 94, 136, 178].map((y) => (
                <line key={y} x1="0" y1={y} x2="700" y2={y} stroke="#e4e9ed" />
              ))}
              <path d={chartArea('logins')} fill="url(#area)" />
              <polyline points={chartLine('logins')} fill="none" stroke="#d0a213" strokeWidth="3" />
              {activity.map((week, index) => {
                const [x, y] = chartPoint(week.logins, index);
                return (
                  <circle
                    key={`login-${week.label}`}
                    cx={x}
                    cy={y}
                    r="4"
                    fill="white"
                    stroke="#d0a213"
                    strokeWidth="3"
                  />
                );
              })}
              <polyline
                points={chartLine('completions')}
                fill="none"
                stroke="#07394d"
                strokeWidth="3"
              />
              {activity.map((week, index) => {
                const [x, y] = chartPoint(week.completions, index);
                return (
                  <circle
                    key={`study-${week.label}`}
                    cx={x}
                    cy={y}
                    r="4"
                    fill="white"
                    stroke="#07394d"
                    strokeWidth="3"
                  />
                );
              })}
            </svg>
            <div className="x-labels">
              {activity.map((week) => (
                <span key={week.label}>{week.label}</span>
              ))}
            </div>
          </div>
        </section>
        <section className="card stages">
          <div className="card-head">
            <div>
              <h2>Onboarding Stages</h2>
              <p>Students by their current pipeline stage</p>
            </div>
          </div>
          <div className="stage-body">
            <div className="donut" style={{ background: donutBackground }}>
              <div>
                <b>{overview?.students ?? '—'}</b>
                <small>
                  Total
                  <br />
                  students
                </small>
              </div>
            </div>
            <div className="stage-list">
              {stages.map((stage, index) => (
                <div key={stage._id}>
                  <i style={{ background: stageColors[index % stageColors.length] }} />
                  {stage._id}
                  <span>
                    {stage.count} ({total ? ((stage.count / total) * 100).toFixed(1) : '0.0'}%)
                  </span>
                </div>
              ))}
              {!stages.length && <p className="muted">No student records yet.</p>}
            </div>
          </div>
        </section>
      </div>
      <section className="card recent">
        <div className="card-head">
          <div>
            <h2>Recent Students</h2>
            <p>The latest students and their current status.</p>
          </div>
          <button className="text-link" onClick={() => setPage('Students')}>
            View all students <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="table-tools">
          <label className="search">
            <Search size={16} />
            <input
              placeholder="Search students..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <button className="filter">
            <SlidersHorizontal size={16} /> Filter
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Stage</th>
              <th>CRO</th>
              <th>Next action</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {overviewPagination.rows.map((s, i) => (
              <tr key={s[0]}>
                <td>
                  <div className="student">
                    <div className={`person p${i}`}>
                      {s[0]
                        .split(' ')
                        .map((x) => x[0])
                        .join('')}
                    </div>
                    <div>
                      <b>{s[0]}</b>
                      <small>{s[1]}</small>
                    </div>
                  </div>
                </td>
                <td>
                  <span
                    className={
                      'badge ' +
                      (s[2] === 'Active'
                        ? 'active-b'
                        : s[2] === 'Needs attention'
                          ? 'attention'
                          : 'onboard')
                    }
                  >
                    {s[2]}
                  </span>
                </td>
                <td>{s[3]}</td>
                <td>{s[4]}</td>
                <td>
                  <button className="more">
                    <MoreHorizontal size={18} />
                  </button>
                </td>
              </tr>
            ))}
            {!visible.length && (
              <tr>
                <td colSpan={5} className="muted">
                  {records.length ? 'No students match this search.' : 'No student records yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <TablePagination pagination={overviewPagination} itemLabel="students" />
      </section>
    </>
  );
}
