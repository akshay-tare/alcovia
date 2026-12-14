/**
 * Payments Page — Mocks workspace page.
 *
 * This screen lets operators inspect or trigger simulated provider activity while all delivered messages and payment records come from the backend.
 */

import { useState } from 'react';
import {
  Plus,
  ArrowRight,
  Search,
  ChevronDown,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  CircleAlert,
} from 'lucide-react';

export default function PaymentsPage({ paymentRows = [] }) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const pageCount = Math.max(1, Math.ceil(paymentRows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visiblePayments = paymentRows.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => index === 0 || index === pageCount - 1 || Math.abs(index - currentPage) <= 1,
  );
  const firstPayment = paymentRows.length ? currentPage * pageSize + 1 : 0;
  const lastPayment = Math.min((currentPage + 1) * pageSize, paymentRows.length);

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
        <div className="payment-stat-card">
          <span className="payment-stat-icon collected" aria-hidden="true"><CircleDollarSign size={20} /></span>
          <div className="payment-stat-copy">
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
        </div>
        <div className="payment-stat-card">
          <span className="payment-stat-icon pending" aria-hidden="true"><Clock3 size={20} /></span>
          <div className="payment-stat-copy">
            <small>Pending</small>
            <b>{paymentRows.filter((x) => x.status === 'pending').length}</b>
            <span>Awaiting confirmation</span>
          </div>
        </div>
        <div className="payment-stat-card">
          <span className="payment-stat-icon failed" aria-hidden="true"><CircleAlert size={20} /></span>
          <div className="payment-stat-copy">
            <small>Failed</small>
            <b>{paymentRows.filter((x) => x.status === 'failed').length}</b>
            <span>Recorded attempts</span>
          </div>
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
            {visiblePayments.map((row) => (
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
        {paymentRows.length > pageSize && (
          <div className="payments-pagination" aria-label="Payment table pagination">
            <span>
              Showing {firstPayment}–{lastPayment} of {paymentRows.length} payments
            </span>
            <div className="payments-pagination-controls">
              <label>
                <span>Rows</span>
                <select
                  aria-label="Rows per page for payments"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(0);
                  }}
                >
                  {[10, 25, 50].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage === 0}
                onClick={() => setPage(Math.max(0, currentPage - 1))}
              >
                <ChevronLeft size={15} />
              </button>
              {pageNumbers.map((pageNumber, index) => (
                <span className="payments-page-number" key={pageNumber}>
                  {index > 0 && pageNumber - pageNumbers[index - 1] > 1 && (
                    <span className="payments-pagination-ellipsis" aria-hidden="true">
                      …
                    </span>
                  )}
                  <button
                    type="button"
                    className={pageNumber === currentPage ? 'active' : ''}
                    aria-label={`Page ${pageNumber + 1}`}
                    aria-current={pageNumber === currentPage ? 'page' : undefined}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber + 1}
                  </button>
                </span>
              ))}
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
