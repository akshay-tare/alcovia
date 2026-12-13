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
    visibleMenu,
    openTrial,
    closeTrial,
    simulatorAction,
    saveAutomation,
    toggle,
    createTrial,
    pageProps,
  } = props;
  return (
    <>
      <div className="stats">
        <div className="stat">
          <span className="stat-icon gold">
            <UsersRound />
          </span>
          <div>
            <b>128</b>
            <small>Students</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
        <div className="stat">
          <span className="stat-icon rose">
            <PlaySquare />
          </span>
          <div>
            <b>24</b>
            <small>Onboarding</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
        <div className="stat">
          <span className="stat-icon gold">
            <ChartNoAxesColumnIncreasing />
          </span>
          <div>
            <b>96</b>
            <small>Active</small>
          </div>
          <ArrowUpRight className="trend" />
        </div>
        <div className="stat">
          <span className="stat-icon rose">
            <TriangleAlert />
          </span>
          <div>
            <b>8</b>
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
                Logins
              </span>
              <span>
                <i className="dot navy" />
                Content completions
              </span>
            </div>
          </div>
          <div className="chart">
            <div className="y-labels">
              <span>1,200</span>
              <span>900</span>
              <span>600</span>
              <span>300</span>
              <span>0</span>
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
              <path
                d="M5 125 L100 110 L195 91 L290 98 L385 73 L480 57 L575 44 L685 20 L685 178 L5 178Z"
                fill="url(#area)"
              />
              <polyline
                points="5,125 100,110 195,91 290,98 385,73 480,57 575,44 685,20"
                fill="none"
                stroke="#d0a213"
                strokeWidth="3"
              />
              {[
                [5, 125],
                [100, 110],
                [195, 91],
                [290, 98],
                [385, 73],
                [480, 57],
                [575, 44],
                [685, 20],
              ].map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r="4" fill="white" stroke="#d0a213" strokeWidth="3" />
              ))}
              <polyline
                points="5,160 100,150 195,134 290,142 385,122 480,103 575,91 685,70"
                fill="none"
                stroke="#07394d"
                strokeWidth="3"
              />
              {[
                [5, 160],
                [100, 150],
                [195, 134],
                [290, 142],
                [385, 122],
                [480, 103],
                [575, 91],
                [685, 70],
              ].map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r="4" fill="white" stroke="#07394d" strokeWidth="3" />
              ))}
            </svg>
            <div className="x-labels">
              <span>Nov 4</span>
              <span>Nov 11</span>
              <span>Nov 18</span>
              <span>Nov 25</span>
              <span>Dec 2</span>
              <span>Dec 9</span>
              <span>Dec 16</span>
              <span>Dec 23</span>
            </div>
          </div>
        </section>
        <section className="card stages">
          <div className="card-head">
            <div>
              <h2>Onboarding Stages</h2>
              <p>Progress of students in onboarding</p>
            </div>
          </div>
          <div className="stage-body">
            <div className="donut">
              <div>
                <b>24</b>
                <small>
                  Onboarding
                  <br />
                  students
                </small>
              </div>
            </div>
            <div className="stage-list">
              {[
                ['Account setup', '10 (41.7%)', 'yellow'],
                ['Profile & goals', '6 (25.0%)', 'wine'],
                ['First activity', '5 (20.8%)', 'navy'],
                ['Final setup', '3 (12.5%)', 'gray'],
              ].map(([a, b, c]) => (
                <div key={a}>
                  <i className={c} />
                  {a}
                  <span>{b}</span>
                </div>
              ))}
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
            {visible.map((s, i) => (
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
          </tbody>
        </table>
      </section>
    </>
  );
}
