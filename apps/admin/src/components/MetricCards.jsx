import React from 'react';

/** Shared compact summary tiles used by Admin workspaces. */
export function MetricCards({ items, className = '' }) {
  return (
    <section className={`overview-metrics ${className}`.trim()} aria-label="Page summary">
      {items.map(({ label, value, icon: Icon, tone = 'blue' }) => (
        <article className="overview-metric card" key={label}>
          <span className={`overview-metric-icon ${tone}`} aria-hidden="true">
            {Icon && <Icon size={18} strokeWidth={1.8} />}
          </span>
          <div>
            <b>{value ?? '—'}</b>
            <span>{label}</span>
          </div>
        </article>
      ))}
    </section>
  );
}
