import React from 'react';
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
const assignedStudents = [
  ['Aarav Shah', 'Application', '5 days', 'Follow up on application documents'],
  ['Kavya Kulkarni', 'Counselling', '8 days', 'Schedule counselling session'],
  ['Vihaan Sharma', 'Parent Meeting', '3 days', 'Confirm parent meeting (24 Jan 2025)'],
  ['Ananya Desai', 'Admission', '6 days', 'Check admission form completeness'],
  ['Rohan Menon', 'Enrolled', '2 days', 'Share orientation details'],
];
export function CROProfilePage({ name, onBack }) {
  const [tab, setTab] = React.useState('Assigned students');
  const [auto, setAuto] = React.useState(true);
  return (
    <div className="cro-profile-page">
      <button className="text-link cro-back" onClick={onBack}>
        <ChevronLeft size={16} /> Back to CROs
      </button>
      <section className="card cro-profile-summary">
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
            <p>{name.toLowerCase().replace(' ', '.')}@example.com</p>
          </div>
          <button className="filter">
            <Pencil size={16} /> Edit CRO
          </button>
          <button className="grant">Reassign students</button>
        </div>
        <div className="cro-profile-metrics">
          <div>
            <Activity />
            <span>
              <b>Workload</b>
              <small>32 of 40 students</small>
            </span>
            <i className="cro-meter">
              <b />
            </i>
            <strong>80%</strong>
          </div>
          <div>
            <RefreshCw />
            <b>Auto-assignment</b>
            <button className={'cro-toggle ' + (auto ? 'on' : '')} onClick={() => setAuto(!auto)}>
              <i />
            </button>
            <span>{auto ? 'On' : 'Off'}</span>
          </div>
          <div>
            <TriangleAlert />
            <b>Open escalations</b>
            <strong className="escalation-pill">2</strong>
          </div>
        </div>
      </section>
      <section className="card cro-students-card">
        <div className="cro-tabs">
          {['Assigned students', 'Escalations', 'Activity'].map((x, i) => (
            <button className={tab === x ? 'active' : ''} key={x} onClick={() => setTab(x)}>
              {x}
              {i === 0 ? ' (32)' : i === 1 ? ' (2)' : ''}
            </button>
          ))}
        </div>
        {tab === 'Assigned students' ? (
          <>
            <div className="cro-filter-row">
              <label className="cro-search">
                <Search />
                <input placeholder="Search students..." />
              </label>
              <span>Stage</span>
              <label className="cro-select">
                <select defaultValue="All stages">
                  <option>All stages</option>
                  <option>Application</option>
                  <option>Counselling</option>
                  <option>Parent Meeting</option>
                  <option>Admission</option>
                  <option>Enrolled</option>
                </select>
                <ChevronDown />
              </label>
            </div>
            <div className="cro-table-wrap">
              <table className="cro-assigned-table">
                <thead>
                  <tr>
                    <th>
                      <input type="checkbox" aria-label="Select all students" />
                    </th>
                    <th>Student name ↕</th>
                    <th>Stage</th>
                    <th>Time in stage</th>
                    <th>Next action</th>
                  </tr>
                </thead>
                <tbody>
                  {assignedStudents.map((r, i) => (
                    <tr key={r[0]}>
                      <td>
                        <input type="checkbox" aria-label={`Select ${r[0]}`} />
                      </td>
                      <td>
                        <b>{r[0]}</b>
                      </td>
                      <td>
                        <span className={'stage-chip stage-' + i}>{r[1]}</span>
                      </td>
                      <td>{r[2]}</td>
                      <td>{r[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cro-pagination">
              <span>Showing 1–5 of 32 students</span>
              <div>
                <button disabled>
                  <ChevronLeft /> Previous
                </button>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button className={n === 1 ? 'active' : ''} key={n}>
                    {n}
                  </button>
                ))}
                <button>
                  Next <ChevronRight />
                </button>
              </div>
            </div>
          </>
        ) : tab === 'Escalations' ? (
          <div className="cro-tab-content">
            <h3>Open escalations (2)</h3>
            <p>Items requiring this CRO’s attention.</p>
            {[
              ['Parent onboarding stalled', 'Diya Singh', 'Parent form has been open for 8 hours.'],
              ['Email delivery issue', 'Karan Mehta', 'Parent email returned a permanent bounce.'],
            ].map((x) => (
              <div className="cro-activity-row" key={x[0]}>
                <TriangleAlert />
                <div>
                  <b>{x[0]}</b>
                  <span>
                    {x[1]} · {x[2]}
                  </span>
                </div>
                <button className="filter">Review</button>
              </div>
            ))}
          </div>
        ) : (
          <div className="cro-tab-content">
            <h3>Recent activity</h3>
            <p>Latest updates for {name}.</p>
            {[
              ['Student assigned', 'Aarav Shah added to your portfolio', 'Today · 10:18 AM'],
              ['Parent link sent', 'Onboarding link delivered by WhatsApp', 'Today · 9:42 AM'],
              [
                'Student stage updated',
                'Kavya Kulkarni moved to Counselling',
                'Yesterday · 4:35 PM',
              ],
            ].map((x) => (
              <div className="cro-activity-row" key={x[0]}>
                <Activity />
                <div>
                  <b>{x[0]}</b>
                  <span>
                    {x[1]} · {x[2]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
