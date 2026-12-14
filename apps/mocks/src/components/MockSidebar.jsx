/**
 * Mock Sidebar — reusable Mocks component.
 *
 * Shared controls keep the provider simulation and receiver experience consistent across inboxes.
 */

import { CreditCard, Mail, Smartphone, ShieldCheck } from 'lucide-react';
import { channels } from '../constants/channels.js';
export default function MockSidebar({ accounts, openChannel, setTab, tab }) {
  return (
    <aside className="mock-nav">
      <div className="mock-brand">
        <img
          src="/alcovia-horizontal.svg"
          alt="Alcovia"
          style={{
            width: 178,
            height: 60,
          }}
        />
      </div>
      <span className="nav-label">DEMO SERVICES</span>
      <button
        className={`mock-nav-payments ${tab === 'Payments' ? 'sel' : ''}`}
        onClick={() => setTab('Payments')}
      >
        <CreditCard size={18} />
        Payments
      </button>
      {channels.map((name) => {
        const unread = (accounts[name] || []).reduce(
          (total, account) => total + (account.unreadCount || 0),
          0,
        );
        return (
          <button
            key={name}
            className={`mock-nav-${name.toLowerCase()} ${tab === name ? 'sel' : ''}`}
            onClick={() => openChannel(name)}
          >
            {name === 'Email' ? (
              <Mail size={18} />
            ) : name === 'SMS' ? (
              <Smartphone size={18} />
            ) : (
              <span className="mock-whatsapp-icon" role="img" aria-label="WhatsApp" />
            )}
            {name}
            {unread > 0 && <i aria-label={`${unread} unread messages`}>{unread}</i>}
          </button>
        );
      })}
      <div className="mock-note">
        <ShieldCheck size={19} />
        <b>Safe demo mode</b>
        <span>Payments and delivery are simulated.</span>
      </div>
    </aside>
  );
}
