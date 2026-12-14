/**
 * Flow Progress — reusable client component.
 *
 * Shared presentation keeps common onboarding and app interactions consistent without coupling separate routes.
 */

import React from 'react';

export default function FlowProgress({ items, active }) {
  return (
    <div className="flow-progress">
      {items.map((item, index) => (
        <React.Fragment key={item}>
          <div
            className={'flow-step ' + (index < active ? 'done' : index === active ? 'active' : '')}
          >
            {index < active ? <span>✓</span> : <span>{index + 1}</span>}
            <small>{item}</small>
          </div>
          {index < items.length - 1 && <i className={index < active ? 'filled' : ''} />}
        </React.Fragment>
      ))}
    </div>
  );
}
