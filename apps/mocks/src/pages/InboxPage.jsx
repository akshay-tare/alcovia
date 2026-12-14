/**
 * Inbox Page — Mocks workspace page.
 *
 * This screen lets operators inspect or trigger simulated provider activity while all delivered messages and payment records come from the backend.
 */

import {
  Mail,
  Smartphone,
  MessageCircle,
  ChevronDown,
  Plus,
  ArrowLeft,
  Check,
  MoreVertical,
  ArrowRight,
  CheckCheck,
  Smile,
  Paperclip,
  Send,
  CheckCircle2,
} from 'lucide-react';
export default function InboxPage({
  account,
  accounts,
  channel,
  inboxes,
  setAccount,
  setInboxRefresh,
  setTab,
}) {
  return (
    <div className="inbox-layout">
      <div className="inbox-head">
        <div className={'channel-logo ' + channel.toLowerCase()}>
          {channel === 'Email' ? <Mail /> : channel === 'SMS' ? <Smartphone /> : <MessageCircle />}
        </div>
        <div>
          <h1>{channel} inbox</h1>
          <p>Select an account to preview received notifications.</p>
        </div>
        <button className="inbox-refresh" onClick={() => setInboxRefresh((value) => value + 1)}>
          Refresh
        </button>
      </div>
      <div className="inbox-card">
        <div className="account-bar">
          <div className="account-label">SIGNED IN AS</div>
          {accounts[channel].length ? (
            <select value={account} onChange={(e) => setAccount(e.target.value)}>
              {accounts[channel].map((item) => (
                <option key={item._id} value={item.address}>
                  {item.address}
                </option>
              ))}
            </select>
          ) : (
            <div className="empty-account">
              No {channel === 'Email' ? 'email' : channel === 'SMS' ? 'mobile' : 'WhatsApp'}{' '}
              accounts yet <ChevronDown size={15} />
            </div>
          )}
          <button title="Add account" onClick={() => setTab('Sales page')}>
            <Plus size={17} /> Add account
          </button>
        </div>
        {inboxes[channel].length ? (
          channel === 'Email' ? (
            <div className="email-view email-list">
              <div className="email-toolbar">
                <ArrowLeft />
                <Check size={17} />
                <MoreVertical />
              </div>
              {inboxes.Email.map((message) => (
                <article className="email-message" key={message._id}>
                  <h2>{message.subject}</h2>
                  <div className="email-from">
                    <div className="sender-avatar">A</div>
                    <div>
                      <b>{message.from}</b>
                      <small>to {account}</small>
                    </div>
                    <span>
                      {new Date(message.createdAt).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="email-body">
                    <p>{message.body}</p>
                    {message.actionUrl && (
                      <p>
                        <a href={message.actionUrl}>
                          Continue secure onboarding <ArrowRight size={14} />
                        </a>
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="chat-view">
              <div className="chat-top">
                <div className="sender-avatar">A</div>
                <div>
                  <b>{inboxes[channel][0].from}</b>
                  <small>
                    {channel === 'WhatsApp'
                      ? 'Business account · verified'
                      : 'Alcovia notifications'}
                  </small>
                </div>
                <MoreVertical />
              </div>
              <div className="chat-wall">
                <div className="day-pill">TODAY</div>
                {[...inboxes[channel]].reverse().map((message) => (
                  <div className="bubble" key={message._id}>
                    {message.body}
                    {message.actionUrl && (
                      <a className="message-link" href={message.actionUrl}>
                        Open Alcovia link
                      </a>
                    )}
                    <small>
                      {new Date(message.createdAt).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      <CheckCheck size={14} />
                    </small>
                  </div>
                ))}
              </div>
              <div className="chat-compose">
                <Smile />
                <span>This is a read-only demo inbox</span>
                <Paperclip />
                <Send />
              </div>
            </div>
          )
        ) : (
          <div className="empty-inbox">
            <div className="empty-illustration">
              {channel === 'Email' ? (
                <Mail />
              ) : channel === 'SMS' ? (
                <Smartphone />
              ) : (
                <MessageCircle />
              )}
            </div>
            <h2>Your {channel} inbox is empty</h2>
            <p>
              Complete a successful checkout to create a demo account and receive the onboarding
              message here.
            </p>
            <button onClick={() => setTab('Sales page')}>
              Open Razorpay sales page <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="inbox-foot">
        <span>
          <CheckCircle2 size={15} /> Mock receiver · messages appear after notification dispatch
        </span>
        <span>Preview only</span>
      </div>
    </div>
  );
}
