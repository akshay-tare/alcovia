/**
 * Payments Page — Mocks workspace page.
 *
 * This screen lets operators inspect or trigger simulated provider activity while all delivered messages and payment records come from the backend.
 */

import { Plus, ArrowRight, Search, ChevronDown, MoreVertical } from 'lucide-react';
export default function PaymentsPage({ paymentRows }) {
  return (
    <div className="payments-layout">
      <div className="payments-heading">
        <div>
          <span className="eyebrow">PAYMENT OPERATIONS</span>
          <h1>Payments</h1>
          <p>Razorpay sales and checkout activity.</p>
        </div>
        <a className="sales-link" href="/sales" target="_blank" rel="noopener noreferrer">
          <Plus size={16} /> Open Razorpay sales page <ArrowRight size={16} />
        </a>
      </div>
      <div className="payment-stats">
        <div>
          <small>Total collected</small>
          <b>
            ₹
            {(
              paymentRows
                .filter((x) => x.status === 'captured')
                .reduce((sum, x) => sum + Number(x.amount || 0), 0) / 100
            ).toLocaleString('en-IN')}
          </b>
          <span>
            {paymentRows.filter((x) => x.status === 'captured').length} successful payments
          </span>
        </div>
        <div>
          <small>Pending</small>
          <b>{paymentRows.filter((x) => x.status === 'pending').length}</b>
          <span>Awaiting confirmation</span>
        </div>
        <div>
          <small>Failed</small>
          <b>{paymentRows.filter((x) => x.status === 'failed').length}</b>
          <span>Recorded attempts</span>
        </div>
      </div>
      <section className="payments-card">
        <div className="payments-tools">
          <label>
            <Search size={16} />
            <input placeholder="Search payments" />
          </label>
          <button>
            All statuses <ChevronDown size={14} />
          </button>
          <button>
            Last 30 days <ChevronDown size={14} />
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Payment</th>
              <th>Parent / student</th>
              <th>Contact</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Created</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {paymentRows.map((row) => (
              <tr key={row._id}>
                <td>
                  <b>{row._id}</b>
                  <small>Alcovia Launchpad</small>
                </td>
                <td>{row.customer?.name || '—'}</td>
                <td>{row.customer?.email || row.customer?.phone || '—'}</td>
                <td>
                  <b>₹{(Number(row.amount || 0) / 100).toLocaleString('en-IN')}</b>
                </td>
                <td>
                  <span className={'payment-status ' + row.status}>{row.status}</span>
                </td>
                <td>{new Date(row.createdAt).toLocaleString()}</td>
                <td>
                  <MoreVertical size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
