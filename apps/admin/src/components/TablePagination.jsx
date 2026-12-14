/**
 * Shared table paging for Admin lists.
 *
 * Paging stays in the browser because each page currently loads its full list from the API.
 * Keeping the state in this hook gives every table the same page reset, count, and bounds rules.
 */
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Keeps table paging local to each table and clamps page state after refreshes. */
export function useTablePagination(rows = [], initialPageSize = 10, resetKey = undefined) {
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(initialPageSize);
  // Search and filter changes can shrink the result set, so start again at page one.
  React.useEffect(() => setPage(0), [resetKey]);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  // Clamp the visible page immediately when a refresh removes rows from the last page.
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * pageSize;

  return {
    rows: rows.slice(start, start + pageSize),
    page: currentPage,
    pageCount,
    pageSize,
    setPage,
    setPageSize: (size) => {
      setPageSize(Number(size));
      setPage(0);
    },
    total: rows.length,
  };
}

/** One compact, accessible pagination footer shared by Admin tables. */
export function TablePagination({ pagination, itemLabel = 'records' }) {
  const { page, pageCount, pageSize, setPage, setPageSize, total } = pagination;
  // Avoid adding a footer when all matching rows already fit on one page.
  if (total <= pageSize) return null;
  const first = total ? page * pageSize + 1 : 0;
  const last = Math.min((page + 1) * pageSize, total);
  // Keep the footer compact while always exposing the first, current, and last pages.
  const pages = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => index === 0 || index === pageCount - 1 || Math.abs(index - page) <= 1,
  );

  return (
    <div className="table-pagination" aria-label="Table pagination">
      <span className="table-pagination-count">
        Showing {first}–{last} of {total} {itemLabel}
      </span>
      <div className="table-pagination-controls">
        <label>
          <span>Rows</span>
          <select
            aria-label={`Rows per page for ${itemLabel}`}
            value={pageSize}
            onChange={(event) => setPageSize(event.target.value)}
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
          disabled={page === 0}
          onClick={() => setPage(Math.max(0, page - 1))}
        >
          <ChevronLeft size={15} />
        </button>
        {pages.map((index, position) => (
          <React.Fragment key={index}>
            {position > 0 && index - pages[position - 1] > 1 && (
              <span className="table-pagination-ellipsis" aria-hidden="true">
                …
              </span>
            )}
            <button
              type="button"
              className={index === page ? 'active' : ''}
              aria-label={`Page ${index + 1}`}
              aria-current={index === page ? 'page' : undefined}
              onClick={() => setPage(index)}
            >
              {index + 1}
            </button>
          </React.Fragment>
        ))}
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= pageCount - 1}
          onClick={() => setPage(Math.min(pageCount - 1, page + 1))}
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
