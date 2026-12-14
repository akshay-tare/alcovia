/** Admin landing page with live operational metrics and student activity. */

import React from 'react';
import {
  Activity,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  CreditCard,
  MoreHorizontal,
  PlaySquare,
  Search,
  TriangleAlert,
  UsersRound,
} from 'lucide-react';
import { TablePagination, useTablePagination } from '../components/TablePagination.jsx';
import { MetricCards } from '../components/MetricCards.jsx';
import { TableSectionHeader } from '../components/TableSectionHeader.jsx';

const stageColor = (name) => {
  // Match the same state colors used by tables and badges throughout Admin.
  const stage = String(name || '').toLowerCase();
  if (stage === 'active') return '#16834a';
  if (stage.includes('attention') || stage.includes('failed')) return '#b4233e';
  if (stage.includes('onboarding') || stage.includes('install') || stage.includes('details'))
    return '#d0a215';
  return '#8195a1';
};

const nextAction = (stage) => {
  // Translate backend lifecycle stages into a practical next step for the operator.
  if (stage === 'Parent onboarding') return 'Complete parent setup';
  if (stage === 'Student details') return 'Complete student details';
  if (stage === 'App install') return 'Sign in to the student app';
  if (stage === 'Active') return 'Review student progress';
  if (stage === 'Needs attention') return 'Review this record';
  return 'Review onboarding';
};

const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

const formatUpdatedAt = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

export default function OverviewPage({
  overview,
  records = [],
  visible = [],
  q,
  setQ,
  setPage,
  setSelected,
}) {
  // All metric inputs come from the API; the chart geometry below only formats those records.
  const [activeWeek, setActiveWeek] = React.useState(null);
  const [activeStage, setActiveStage] = React.useState(null);
  const [stageFilter, setStageFilter] = React.useState('All stages');
  const stages = overview?.stages || [];
  const totalByStage = stages.reduce((sum, item) => sum + number(item.count), 0);
  const nonEmptyStages = stages.filter((item) => number(item.count) > 0);
  let stageCursor = 0;
  // Keep the stage ranges so the donut can identify the exact segment under the pointer.
  const stageSegments = nonEmptyStages.map((item) => {
    const start = stageCursor;
    stageCursor += (number(item.count) / totalByStage) * 100;
    return { item, start, end: stageCursor };
  });
  // Build the stage distribution as CSS segments so the chart stays dependency-free.
  const donutBackground = totalByStage
    ? `conic-gradient(${stageSegments
        .map(({ item, start, end }) => `${stageColor(item._id)} ${start}% ${end}%`)
        .join(', ')})`
    : '#e6edf1';

  const handleDonutPointer = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    const offsetX = event.clientX - centerX;
    const offsetY = event.clientY - centerY;
    const distanceFromCenter = Math.hypot(offsetX, offsetY);

    // The center hole describes the total; the colored ring maps to individual stages.
    if (distanceFromCenter < bounds.width * 0.33) {
      setActiveStage('all');
      return;
    }

    // CSS conic gradients begin at 12 o'clock and progress clockwise.
    const degrees = (Math.atan2(offsetY, offsetX) * (180 / Math.PI) + 450) % 360;
    const percentage = (degrees / 360) * 100;
    const segment = stageSegments.find(
      ({ start, end }) => percentage >= start && percentage < end,
    );
    setActiveStage(segment?.item._id || 'all');
  };
  const activeStageRecord = stages.find((item) => item._id === activeStage);
  const activeStageCount = number(activeStageRecord?.count);
  const activeStagePercentage = totalByStage
    ? Math.round((activeStageCount / totalByStage) * 100)
    : 0;

  const activity = overview?.activity || [];
  const rawChartMaximum = Math.max(
    1,
    ...activity.flatMap((week) => [number(week.logins), number(week.studyLogs)]),
  );
  const chartMaximum = Math.max(4, Math.ceil(rawChartMaximum / 4) * 4);
  const hasActivity = activity.some((week) => number(week.logins) || number(week.studyLogs));
  // Map weekly counts into the SVG viewBox, keeping a single scale for both activity lines.
  const chartPoint = (value, index) => {
    const x = activity.length < 2 ? 490 : 10 + (index * 960) / (activity.length - 1);
    const y = 170 - (number(value) / chartMaximum) * 145;
    return [x, y];
  };
  // Resolve the nearest plotted week from any horizontal position in the chart plot.
  // This makes the whole date column interactive instead of requiring a precise point hover.
  const handleChartPointerMove = (event) => {
    if (!activity.length) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width) return;
    const viewBoxX = ((event.clientX - bounds.left) / bounds.width) * 980;
    const index = activity.length < 2
      ? 0
      : Math.max(0, Math.min(activity.length - 1, Math.round(((viewBoxX - 10) / 960) * (activity.length - 1))));
    setActiveWeek(activity[index]);
  };
  const chartLine = (key) =>
    activity.map((week, index) => chartPoint(week[key], index).join(',')).join(' ');
  const chartArea = (key) => {
    if (!activity.length) return '';
    const points = activity.map((week, index) => chartPoint(week[key], index));
    return `M${points.map(([x, y]) => `${x} ${y}`).join(' L')} L970 170 L10 170Z`;
  };
  const chartScale = [1, 0.75, 0.5, 0.25, 0].map((ratio) => Math.round(chartMaximum * ratio));

  const loggedIn = number(overview?.studentsLoggedIn);
  const setupComplete = number(overview?.setupCompletedStudents);
  const setupRate = loggedIn ? Math.min(100, Math.round((setupComplete / loggedIn) * 100)) : 0;
  const delivered = number(overview?.notificationHealth?.deliveredLast7Days);
  const failed = number(overview?.notificationHealth?.failedLast7Days);
  const deliveryTotal = delivered + failed;
  const deliveryRate = deliveryTotal ? Math.round((delivered / deliveryTotal) * 100) : 0;

  const visibleStages = [...new Set(records.map((student) => student.stage).filter(Boolean))];
  const recentStudents = visible.filter(
    (student) => stageFilter === 'All stages' || student.stage === stageFilter,
  );
  // Reset the table page when either search or stage filtering changes the visible records.
  const pagination = useTablePagination(recentStudents, 10, `${q}|${stageFilter}`);
  const openStudent = (student) => {
    setSelected(student);
    setPage('Student details');
  };

  const metrics = [
    { label: 'Total students', value: overview?.students, icon: UsersRound, tone: 'gold' },
    { label: 'In onboarding', value: overview?.onboardingStudents, icon: PlaySquare, tone: 'rose' },
    { label: 'Active students', value: overview?.activeStudents, icon: Activity, tone: 'green' },
    {
      label: 'Setup completed',
      value: overview?.setupCompletedStudents,
      icon: ChartNoAxesColumnIncreasing,
      tone: 'blue',
    },
    {
      label: 'Captured payments',
      value: overview?.capturedPayments,
      icon: CreditCard,
      tone: 'gold',
    },
    { label: 'Needs attention', value: overview?.attention, icon: TriangleAlert, tone: 'rose' },
  ];

  return (
    <>
      <MetricCards
        items={metrics.map((item) => ({
          ...item,
          value: item.value == null ? '—' : number(item.value).toLocaleString('en-IN'),
        }))}
      />

      <div className="analytics overview-analytics">
        <section className="card activity overview-activity-card">
          <div className="card-head">
            <div>
              <h2>Weekly activity</h2>
              <p>First student logins and study logs · last 8 weeks</p>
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
          {hasActivity ? (
            <div className="chart overview-chart">
              <div className="y-labels">
                {chartScale.map((value, index) => (
                  <span key={`${value}-${index}`}>{value}</span>
                ))}
              </div>
              <svg
                viewBox="0 0 980 190"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Weekly student first logins and study logs"
                onMouseMove={handleChartPointerMove}
                onMouseLeave={() => setActiveWeek(null)}
              >
                <defs>
                  <linearGradient id="overview-login-area" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#d2a510" stopOpacity=".2" />
                    <stop offset="1" stopColor="#d2a510" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[25, 61, 97, 134, 170].map((y) => (
                  <line key={y} x1="0" y1={y} x2="980" y2={y} stroke="#e4e9ed" />
                ))}
                <path d={chartArea('logins')} fill="url(#overview-login-area)" />
                <polyline
                  points={chartLine('logins')}
                  fill="none"
                  stroke="#c79a08"
                  strokeWidth="2.5"
                />
                {activity.map((week, index) => {
                  const [x, y] = chartPoint(week.logins, index);
                  return (
                    <circle
                      key={`login-${week.label}`}
                      cx={x}
                      cy={y}
                      r={activeWeek?.label === week.label ? '5' : '3.5'}
                      fill="white"
                      stroke="#c79a08"
                      strokeWidth="2.5"
                      tabIndex="0"
                      aria-label={`${week.label}: ${number(week.logins)} first logins and ${number(week.studyLogs)} study logs`}
                      onFocus={() => setActiveWeek(week)}
                      onBlur={() => setActiveWeek(null)}
                    >
                      <title>
                        {week.label}: {number(week.logins)} first logins
                      </title>
                    </circle>
                  );
                })}
                <polyline
                  points={chartLine('studyLogs')}
                  fill="none"
                  stroke="#07394d"
                  strokeWidth="2.5"
                />
                {activity.map((week, index) => {
                  const [x, y] = chartPoint(week.studyLogs, index);
                  return (
                    <circle
                      key={`study-${week.label}`}
                      cx={x}
                      cy={y}
                      r={activeWeek?.label === week.label ? '5' : '3.5'}
                      fill="white"
                      stroke="#07394d"
                      strokeWidth="2.5"
                      tabIndex="0"
                      aria-label={`${week.label}: ${number(week.logins)} first logins and ${number(week.studyLogs)} study logs`}
                      onFocus={() => setActiveWeek(week)}
                      onBlur={() => setActiveWeek(null)}
                    >
                      <title>
                        {week.label}: {number(week.studyLogs)} study logs
                      </title>
                    </circle>
                  );
                })}
              </svg>
              {activeWeek && (
                <div className="overview-chart-tooltip" role="status">
                  <b>{activeWeek.label}</b>
                  <span><i className="dot yellow" /> First logins <strong>{number(activeWeek.logins)}</strong></span>
                  <span><i className="dot navy" /> Study logs <strong>{number(activeWeek.studyLogs)}</strong></span>
                </div>
              )}
              <div className="x-labels">
                {activity.map((week) => (
                  <span
                    key={week.label}
                    role="button"
                    tabIndex={0}
                    aria-label={`${week.label}: ${number(week.logins)} first logins and ${number(week.studyLogs)} study logs`}
                    onMouseEnter={() => setActiveWeek(week)}
                    onMouseLeave={() => setActiveWeek(null)}
                    onFocus={() => setActiveWeek(week)}
                    onBlur={() => setActiveWeek(null)}
                  >
                    {week.label}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="overview-chart-empty">
              <Activity size={20} />
              <span>No first logins or study logs recorded in this period.</span>
            </div>
          )}
        </section>

        <section className="card stages overview-stages-card">
          <div className="card-head">
            <div>
              <h2>Pipeline by stage</h2>
              <p>Current student records</p>
            </div>
          </div>
          <div className="stage-body overview-stage-body">
            <div
              className="donut overview-donut"
              style={{ background: donutBackground }}
              aria-label={`Students by stage, ${totalByStage} total`}
              role="img"
              tabIndex="0"
              onMouseEnter={handleDonutPointer}
              onMouseMove={handleDonutPointer}
              onMouseLeave={() => setActiveStage(null)}
              onFocus={() => setActiveStage('all')}
              onBlur={() => setActiveStage(null)}
            >
              <div>
                <b>{overview?.students ?? '—'}</b>
                <small>
                  Total
                  <br />
                  students
                </small>
              </div>
            </div>
            <div className="stage-list overview-stage-list">
              {stages.map((item) => (
                <div
                  key={item._id}
                  tabIndex="0"
                  title={`${item._id}: ${number(item.count)} students`}
                  onMouseEnter={() => setActiveStage(item._id)}
                  onMouseLeave={() => setActiveStage(null)}
                  onFocus={() => setActiveStage(item._id)}
                  onBlur={() => setActiveStage(null)}
                >
                  <i style={{ background: stageColor(item._id) }} />
                  <span className="overview-stage-name">{item._id}</span>
                  <b>{number(item.count).toLocaleString('en-IN')}</b>
                </div>
              ))}
              {!stages.length && <p className="muted">No student records yet.</p>}
            </div>
            {activeStage && (
              <div className="overview-stage-tooltip" role="status">
                {activeStage === 'all' ? (
                  <>
                    <b>{totalByStage.toLocaleString('en-IN')} students in {stages.length} stages</b>
                    <span>Stage counts are listed beside the chart.</span>
                  </>
                ) : (
                  <>
                    <b>{activeStage}</b>
                    <span>
                      {activeStageCount.toLocaleString('en-IN')} students ·{' '}
                      {activeStagePercentage}% of pipeline
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="overview-insights" aria-label="Onboarding and notification performance">
        <article className="card overview-progress-card">
          <div className="overview-progress-heading">
            <div>
              <h2>Student setup completion</h2>
              <p>Completed adaptive setup out of first logins</p>
            </div>
            <b>{loggedIn ? `${setupRate}%` : '—'}</b>
          </div>
          <div
            className="overview-progress-track"
            title={`${setupComplete} of ${loggedIn} first logins completed setup (${setupRate}%)`}
            aria-label={`${setupComplete} of ${loggedIn} first logins completed setup (${setupRate}%)`}
          >
            <span style={{ width: `${setupRate}%` }} />
          </div>
          <small>
            {setupComplete.toLocaleString('en-IN')} completed · {loggedIn.toLocaleString('en-IN')}{' '}
            first logins
          </small>
        </article>
        <article className="card overview-progress-card">
          <div className="overview-progress-heading">
            <div>
              <h2>Notification delivery · 7 days</h2>
              <p>Delivered compared with failed messages</p>
            </div>
            <b>{deliveryTotal ? `${deliveryRate}%` : '—'}</b>
          </div>
          <div
            className="overview-progress-track delivery"
            title={`${delivered} delivered and ${failed} failed notifications in the last seven days (${deliveryRate}% delivered)`}
            aria-label={`${delivered} delivered and ${failed} failed notifications in the last seven days (${deliveryRate}% delivered)`}
          >
            <span style={{ width: `${deliveryRate}%` }} />
          </div>
          <small>
            {delivered.toLocaleString('en-IN')} delivered · {failed.toLocaleString('en-IN')} failed
          </small>
        </article>
      </section>

      <section className="card recent overview-recent-card">
        <TableSectionHeader
          title="Recent students"
          description="Latest student records and their current pipeline status."
          meta={<div className="overview-recent-actions">
            {overview?.generatedAt && (
              <small>Updated {formatUpdatedAt(overview.generatedAt)} IST</small>
            )}
            <button className="text-link" onClick={() => setPage('Students')}>
              View students <ArrowUpRight size={15} />
            </button>
          </div>}
          search={<label className="search">
            <Search size={16} />
            <input
              placeholder="Search students or parents…"
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </label>}
          filters={<select
            aria-label="Filter recent students by stage"
            value={stageFilter}
            onChange={(event) => setStageFilter(event.target.value)}
          >
            <option>All stages</option>
            {visibleStages.map((stage) => (
              <option key={stage}>{stage}</option>
            ))}
          </select>}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Stage</th>
                <th>Assigned CRO</th>
                <th>Next action</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pagination.rows.map((student, index) => (
                <tr
                  key={student._id || student.name}
                  className="overview-student-row"
                  tabIndex={0}
                  onClick={() => openStudent(student)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openStudent(student);
                    }
                  }}
                >
                  <td>
                    <div className="student">
                      <div className={`person p${index % 5}`}>
                        {(student.name || 'Student')
                          .split(' ')
                          .map((part) => part[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                      <div>
                        <b>{student.name || 'Student'}</b>
                        <small>
                          {student.email || student.parentEmail || 'Contact not provided'}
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
                      {student.stage || 'Unassigned'}
                    </span>
                  </td>
                  <td>{student.studentCro || student.cro || 'Unassigned'}</td>
                  <td>{nextAction(student.stage)}</td>
                  <td>
                    <button
                      type="button"
                      className="more"
                      aria-label={`Open ${student.name || 'student'} details`}
                      onClick={(event) => {
                        event.stopPropagation();
                        openStudent(student);
                      }}
                    >
                      <MoreHorizontal size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!pagination.total && (
            <p className="muted overview-table-empty">
              {records.length ? 'No students match these filters.' : 'No student records yet.'}
            </p>
          )}
        </div>
        <TablePagination pagination={pagination} itemLabel="students" />
      </section>
    </>
  );
}
