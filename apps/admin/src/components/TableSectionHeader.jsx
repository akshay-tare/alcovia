import React from 'react';

/** Shared two-row heading used above Admin data tables. */
export function TableSectionHeader({
  title,
  description,
  meta,
  actions,
  search,
  filters,
  className = '',
}) {
  return (
    <header className={`table-section-header ${className}`.trim()}>
      <div className="table-section-heading">
        <div className="table-section-title">
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {(meta || actions) && (
          <div className="table-section-meta">
            {meta}
            {actions}
          </div>
        )}
      </div>
      {(search || filters) && (
        <div className="table-section-controls">
          <div className="table-section-search">{search}</div>
          {filters && <div className="table-section-filters">{filters}</div>}
        </div>
      )}
    </header>
  );
}
