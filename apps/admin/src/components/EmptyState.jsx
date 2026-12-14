/**
 * Empty State — reusable Admin component.
 *
 * Shared interaction and presentation stay consistent across workspaces when this behavior is implemented once.
 */

import React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, children }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">
        <Icon size={18} />
      </span>
      <div>
        <b>{title}</b>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
