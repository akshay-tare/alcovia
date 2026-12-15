/**
 * Payments Page — Mocks workspace page.
 *
 * This screen lets operators inspect or trigger simulated provider activity while all delivered messages and payment records come from the backend.
 */

import { Fragment, useState } from 'react';
import {
  Plus,
  ArrowRight,
  Search,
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
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [period, setPeriod] = useState('30');
  const [expanded, setExpanded] = useState(null);
  const filteredPayments = paymentRows.filter((row) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [row._id, row.customer?.name, row.customer?.email, row.customer?.phone].some((value) =>
        String(value || '')
          .toLowerCase()
          .includes(query),
      );
    const matchesPeriod =
      period === 'all' ||
      new Date(row.createdAt).getTime() >= Date.now() - Number(period) * 86400000;
    return matchesSearch && (status === 'all' || row.status === status) && matchesPeriod;
  });
  const pageCount = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visiblePayments = filteredPayments.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => index === 0 || index === pageCount - 1 || Math.abs(index - currentPage) <= 1,
  );
  const firstPayment = filteredPayments.length ? currentPage * pageSize + 1 : 0;
  const lastPayment = Math.min((currentPage + 1) * pageSize, filteredPayments.length);

  return (
    <div className="payments-layout">
      <div className="payments-heading">
        <div>
          <span className="eyebrow">PAYMENT OPERATIONS</span>
          <h1>Payments</h1>
          <p>Razorpay payments and checkout activity.</p>
        </div>
        <a className="sales-link" href="/razorpay" target="_blank" rel="noopener noreferrer">
          <Plus size={16} /> Open Razorpay payment page <ArrowRight size={16} />
        </a>
      </div>
      <div className="payment-stats">
        <div className="payment-stat-card">
          <span className="payment-stat-icon collected" aria-hidden="true">
            <CircleDollarSign size={20} />
          </span>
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
          <span className="payment-stat-icon pending" aria-hidden="true">
            <Clock3 size={20} />
          </span>
          <div className="payment-stat-copy">
            <small>Pending</small>
            <b>{paymentRows.filter((x) => x.status === 'pending').length}</b>
            <span>Awaiting confirmation</span>
          </div>
        </div>
        <div className="payment-stat-card">
          <span className="payment-stat-icon failed" aria-hidden="true">
            <CircleAlert size={20} />
          </span>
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
            <input
              placeholder="Search payments"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
            />
          </label>
          <select
            aria-label="Payment status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            <option value="all">All statuses</option>
            {['captured', 'pending', 'failed', 'trial'].map((value) => (
              <option key={value} value={value}>
                {value[0].toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>
          <select
            aria-label="Payment date range"
            value={period}
            onChange={(event) => {
              setPeriod(event.target.value);
              setPage(0);
            }}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </select>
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
              <Fragment key={row._id}>
                <tr>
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
                    <button
                      type="button"
                      aria-label={`Payment details ${row._id}`}
                      aria-expanded={expanded === row._id}
                      onClick={() => setExpanded(expanded === row._id ? null : row._id)}
                    >
                      <MoreVertical size={16} />
                    </button>
                  </td>
                </tr>
                {expanded === row._id && (
                  <tr>
                    <td colSpan={7}>
                      Payment reference: {row._id} · Status: {row.status} · Contact:{' '}
                      {row.customer?.phone || row.customer?.email || 'Not provided'}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {!visiblePayments.length && (
              <tr>
                <td colSpan={7}>No payments match your filters.</td>
              </tr>
            )}
          </tbody>
        </table>
        {filteredPayments.length > pageSize && (
          <div className="payments-pagination" aria-label="Payment table pagination">
            <span>
              Showing {firstPayment}–{lastPayment} of {filteredPayments.length} payments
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
