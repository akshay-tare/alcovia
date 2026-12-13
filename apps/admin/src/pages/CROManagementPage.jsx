import React from 'react';
import {
  CheckCircle2,
  TriangleAlert,
  UsersRound,
  GraduationCap,
  Search,
  ChevronDown,
  MoreHorizontal,
} from 'lucide-react';
const croSeed = [
  {
    name: 'Neha Iyer',
    email: 'neha@example.com',
    status: 'Active',
    assigned: 32,
    capacity: 40,
    escalations: 2,
    auto: true,
    initials: 'NI',
    tone: 'rose',
  },
  {
    name: 'Rohit Mehta',
    email: 'rohit@example.com',
    status: 'Active',
    assigned: 40,
    capacity: 40,
    escalations: 3,
    auto: false,
    initials: 'RM',
    tone: 'blue',
  },
  {
    name: 'Arjun Nair',
    email: 'arjun@example.com',
    status: 'Active',
    assigned: 28,
    capacity: 40,
    escalations: 1,
    auto: true,
    initials: 'AN',
    tone: 'gold',
  },
  {
    name: 'Sana Khan',
    email: 'sana@example.com',
    status: 'Active',
    assigned: 28,
    capacity: 40,
    escalations: 1,
    auto: true,
    initials: 'SK',
    tone: 'lilac',
  },
  {
    name: 'Dev Joshi',
    email: 'dev@example.com',
    status: 'Invited',
    assigned: 0,
    capacity: 40,
    escalations: 0,
    auto: false,
    initials: 'DJ',
    tone: 'mint',
  },
  {
    name: 'Riya Das',
    email: 'riya@example.com',
    status: 'Inactive',
    assigned: 0,
    capacity: 40,
    escalations: 0,
    auto: false,
    initials: 'RD',
    tone: 'rose',
  },
];
export function CROManagementPage({ onSelect, onInvite }) {
  const [rows, setRows] = React.useState(croSeed),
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
  const toggle = (name) =>
    setRows(
      rows.map((x) =>
        x.name === name
          ? {
              ...x,
              auto: !x.auto,
            }
          : x,
      ),
    );
  return (
    <div className="cro-management">
      <div className="cro-stats">
        <div>
          <UsersRound />
          <span>Total CROs</span>
          <b>6</b>
        </div>
        <div>
          <CheckCircle2 />
          <span>Active CROs</span>
          <b>4</b>
        </div>
        <div>
          <GraduationCap />
          <span>Assigned students</span>
          <b>128</b>
        </div>
        <div>
          <TriangleAlert />
          <span>Open escalations</span>
          <b>7</b>
        </div>
      </div>
      <section className="card cro-list-card">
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
              {filtered.map((x) => (
                <tr key={x.name}>
                  <td>
                    <button className="cro-person" onClick={() => onSelect(x.name)}>
                      <i className={x.tone}>{x.initials}</i>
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
                            width: `${Math.min(100, (x.assigned / x.capacity) * 100)}%`,
                          }}
                        />
                      </i>
                      <span>
                        {x.assigned}/{x.capacity}
                      </span>
                    </div>
                  </td>
                  <td className="cro-escalations">{x.escalations}</td>
                  <td>
                    <button
                      className={'cro-toggle ' + (x.auto ? 'on' : '')}
                      onClick={() => toggle(x.name)}
                      aria-label={`Toggle auto-assign for ${x.name}`}
                    >
                      <i />
                    </button>
                    <span>{x.auto ? 'On' : 'Off'}</span>
                  </td>
                  <td>
                    <button className="more">
                      <MoreHorizontal />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
