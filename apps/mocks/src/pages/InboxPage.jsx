/**
 * Provider-style inbox previews for the local notification receivers.
 * Message content and account choices still come from the backend; only the
 * presentation changes to resemble the app that would normally receive it.
 */
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Mail,
  MessageCircle,
  MoreVertical,
  Paperclip,
  Plus,
  Search,
  Settings,
  Smartphone,
  Smile,
  Star,
  Trash2,
  Video,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ALL_ACCOUNTS } from '../constants/channels.js';

const formatterOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Kolkata',
};

const formatDateTime = (value) => {
  // Stored timestamps are UTC; receiver screens consistently display India local time.
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString('en-IN', formatterOptions);
};

const formatDateHeading = (value) => {
  if (!value) return 'No messages yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const messageDay = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return today === messageDay
    ? 'TODAY'
    : date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      });
};

function useAutoScrollToLatest(scrollContainerRef, messages, account) {
  const isPinnedToLatest = useRef(true);
  const previousAccount = useRef(account);
  const latestMessageId = messages.at(-1)?._id;

  // Position the thread after layout so opening an inbox starts at its newest message.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    if (previousAccount.current !== account) {
      previousAccount.current = account;
      isPinnedToLatest.current = true;
    }

    if (isPinnedToLatest.current && messages.length) {
      container.scrollTop = container.scrollHeight;
    }
  }, [account, latestMessageId, messages.length, scrollContainerRef]);

  // Follow newly delivered items only while the reader was already at the bottom.
  return () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    isPinnedToLatest.current =
      container.scrollHeight - container.scrollTop - container.clientHeight < 48;
  };
}

function AccountBar({ account, accounts, channel, setAccount }) {
  return (
    <div className="account-bar">
      <div className="account-label">RECEIVER ACCOUNT</div>
      <select value={account || ALL_ACCOUNTS} onChange={(event) => setAccount(event.target.value)}>
        <option value={ALL_ACCOUNTS}>All accounts</option>
        {(accounts[channel] || []).map((item) => (
          <option key={item._id} value={item.address}>
            {item.displayName ? `${item.displayName} · ${item.address}` : item.address}
          </option>
        ))}
      </select>
      <button
        title="Open Razorpay payment page to create a receiver account"
        onClick={() => window.open('/razorpay', '_blank', 'noopener,noreferrer')}
      >
        <Plus size={16} /> Add account
      </button>
    </div>
  );
}

function MessageLink({ message }) {
  if (!message.actionUrl) return null;
  return (
    <a className="provider-link" href={message.actionUrl} target="_blank" rel="noreferrer">
      Continue securely <ArrowRight size={14} />
    </a>
  );
}

function GmailLogo() {
  return (
    <svg className="gmail-mark-icon" viewBox="0 0 24 18" role="img" aria-label="Gmail">
      <rect x="2.5" y="2.5" width="19" height="13" rx="1.8" fill="#fff" stroke="#dadce0" />
      <path
        d="M3.2 4 12 10.2 20.8 4"
        fill="none"
        stroke="#EA4335"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M3.2 4v10.2" fill="none" stroke="#4285F4" strokeWidth="2.5" />
      <path d="M20.8 4v10.2" fill="none" stroke="#34A853" strokeWidth="2.5" />
      <path d="M3.2 14.2h3" fill="none" stroke="#FBBC04" strokeWidth="2.5" />
      <path d="M17.8 14.2h3" fill="none" stroke="#EA4335" strokeWidth="2.5" />
    </svg>
  );
}

function LinkedMessageText({ text }) {
  const parts = String(text || '').split(/(https?:\/\/[^\s<>()]+)/gi);
  return parts.map((part, index) =>
    /^https?:\/\//i.test(part) ? (
      <a
        className="message-url"
        href={part}
        key={`${index}-${part}`}
        target="_blank"
        rel="noreferrer"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

function GmailView({ messages, account, onMessageRead }) {
  // List/detail selection stays local, while the server persists unread state across inbox reloads.
  const [selectedId, setSelectedId] = useState('');
  const [readIds, setReadIds] = useState(() => new Set());
  const ordered = [...messages].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const selected = ordered.find((message) => message._id === selectedId);
  const markRead = (messageId) => {
    setReadIds((current) => {
      const next = new Set(current);
      next.add(messageId);
      return next;
    });
  };
  return (
    <section className="gmail-app" aria-label="Gmail inbox preview">
      <header className="gmail-topbar">
        <div className="gmail-wordmark">
          <GmailLogo />
          <span>Gmail</span>
        </div>
        <div className="gmail-search">
          <Search size={19} />
          <span>Search mail</span>
          <ChevronDown size={16} />
        </div>
        <div className="gmail-tools">
          <CircleHelp />
          <Settings />
          <span className="gmail-user">
            {account === ALL_ACCOUNTS ? 'A' : account?.[0]?.toUpperCase() || 'A'}
          </span>
        </div>
      </header>
      <div className="gmail-workspace">
        <div className="gmail-toolbar">
          {selected && (
            <button aria-label="Back to inbox" onClick={() => setSelectedId('')}>
              <ArrowLeft />
            </button>
          )}
          {selected && (
            <>
              <button aria-label="Archive" disabled>
                <Archive />
              </button>
              <button aria-label="Delete" disabled>
                <Trash2 />
              </button>
            </>
          )}
          <strong>{selected ? selected.subject || 'Alcovia notification' : 'Inbox'}</strong>
          <span />
          <small>
            {ordered.length
              ? `${ordered.length} message${ordered.length === 1 ? '' : 's'}`
              : 'No messages'}
          </small>
          <button aria-label="More" disabled>
            <MoreVertical />
          </button>
        </div>
        {selected ? (
          <article className="gmail-message">
            <h2>{selected.subject || 'Alcovia notification'}</h2>
            <div className="gmail-sender">
              <div className="gmail-avatar">{(selected.from || 'A')[0].toUpperCase()}</div>
              <div className="gmail-sender-meta">
                <b>{selected.from || 'Alcovia'}</b>
                <small>
                  to {selected.recipientAddress || (account === ALL_ACCOUNTS ? 'All accounts' : account)}{' '}
                  <ChevronDown size={13} />
                </small>
              </div>
              <time>{formatDateTime(selected.createdAt)}</time>
              <Star size={17} />
              <MoreVertical size={17} />
            </div>
            <div className="gmail-body">
              <p>
                <LinkedMessageText text={selected.body} />
              </p>
              <MessageLink message={selected} />
            </div>
            <div className="gmail-reply">
              <button disabled>Reply</button>
              <button disabled>Forward</button>
            </div>
          </article>
        ) : (
          <div className="gmail-inbox-table" role="list" aria-label="Inbox messages">
            {ordered.map((message) => (
              <button
                className={`gmail-inbox-row ${readIds.has(message._id) || message.isRead || message.readAt ? 'is-read' : 'is-unread'}`}
                key={message._id}
                role="listitem"
                onClick={() => {
                  markRead(message._id);
                  onMessageRead([message._id], message.recipientAddress || account);
                  setSelectedId(message._id);
                }}
              >
                <Star size={15} aria-hidden="true" />
                <b className="gmail-row-sender">{message.from || 'Alcovia'}</b>
                <span className="gmail-row-copy">
                  <strong>{message.subject || 'Alcovia notification'}</strong>
                  <small>
                    {account === ALL_ACCOUNTS && message.recipientAddress
                      ? `to ${message.recipientAddress} · `
                      : ''}
                    {message.body}
                  </small>
                </span>
                <time>{formatDateTime(message.createdAt)}</time>
              </button>
            ))}
            {!ordered.length && <p className="gmail-empty-row">No messages in this inbox.</p>}
          </div>
        )}
      </div>
    </section>
  );
}

function WhatsAppView({ messages, account }) {
  // The API returns newest-first records; reverse them for natural oldest-to-newest chat reading.
  const ordered = [...messages].reverse();
  const wallRef = useRef(null);
  const handleWallScroll = useAutoScrollToLatest(wallRef, ordered, account);
  const sender = ordered[0]?.from || 'Alcovia';
  return (
    <section className="whatsapp-app" aria-label="WhatsApp inbox preview">
      <div className="wa-thread">
        <header className="wa-header">
          <div className="wa-avatar">
            <img src="/apple-touch-icon.png" alt="" />
          </div>
          <div>
            <b>{sender}</b>
            <small>business account</small>
          </div>
          <div className="wa-actions">
            <Video />
            <Search />
            <MoreVertical />
          </div>
        </header>
        <div className="wa-wall" ref={wallRef} onScroll={handleWallScroll}>
          <div className="provider-date">{formatDateHeading(ordered.at(-1)?.createdAt)}</div>
          {ordered.map((message) => (
            <article className="wa-bubble" key={message._id}>
              <p>
                <LinkedMessageText text={message.body} />
              </p>
              <MessageLink message={message} />
              <small>
                {account === ALL_ACCOUNTS && message.recipientAddress && (
                  <span className="message-recipient">To {message.recipientAddress}</span>
                )}
                {formatDateTime(message.createdAt)} <CheckCheck size={14} />
              </small>
            </article>
          ))}
          {!ordered.length && (
            <p className="provider-empty">Messages from Alcovia will appear here.</p>
          )}
        </div>
        <div className="wa-compose">
          <Smile />
          <span>This is a read-only demo inbox</span>
          <Paperclip />
          <span className="wa-mic">●</span>
        </div>
      </div>
    </section>
  );
}

function MessagesView({ messages, account }) {
  // SMS uses the same chronological thread order with a provider-specific visual shell.
  const ordered = [...messages].reverse();
  const wallRef = useRef(null);
  const handleWallScroll = useAutoScrollToLatest(wallRef, ordered, account);
  const sender = ordered[0]?.from || 'Alcovia';
  return (
    <section className="imessage-app" aria-label="Messages inbox preview">
      <div className="imessage-thread">
        <header className="imessage-header">
          <div className="imessage-avatar">
            <img src="/apple-touch-icon.png" alt="" />
          </div>
          <b>{sender}</b>
          <small>{account === ALL_ACCOUNTS ? 'All accounts' : account}</small>
        </header>
        <div className="imessage-wall" ref={wallRef} onScroll={handleWallScroll}>
          <div className="imessage-date">{formatDateHeading(ordered.at(-1)?.createdAt)}</div>
          {ordered.map((message) => (
            <article className="imessage-bubble" key={message._id}>
              <p>
                <LinkedMessageText text={message.body} />
              </p>
              <MessageLink message={message} />
              <time>
                {formatDateTime(message.createdAt)}
                {account === ALL_ACCOUNTS && message.recipientAddress
                  ? ` · ${message.recipientAddress}`
                  : ''}
              </time>
            </article>
          ))}
          {!ordered.length && (
            <p className="provider-empty">Messages from Alcovia will appear here.</p>
          )}
        </div>
        <div className="imessage-compose">
          <button disabled>＋</button>
          <span>Text Message • SMS</span>
          <button className="imessage-send" aria-label="Send" disabled>
            ↑
          </button>
        </div>
      </div>
    </section>
  );
}

function EmptyInbox({ channel, account }) {
  const Icon = channel === 'Email' ? Mail : channel === 'SMS' ? Smartphone : MessageCircle;
  const hasAccount = Boolean(account && account !== ALL_ACCOUNTS);
  return (
    <div className={`empty-inbox empty-inbox-${channel.toLowerCase()}`} role="status">
      <div className="empty-state-content">
        <div className="empty-state-art">
          <div className="empty-illustration">
            <Icon />
          </div>
        </div>
        <span className="empty-state-kicker">{hasAccount ? `${channel} receiver` : 'Demo inbox'}</span>
        <h2>{hasAccount ? 'No messages yet' : `No ${channel} messages yet`}</h2>
        <p>
          {hasAccount
            ? `Notifications sent to ${account} will appear here automatically.`
            : `Notifications sent to any ${channel} account will appear here automatically.`}
        </p>
        <button onClick={() => window.open('/razorpay', '_blank', 'noopener,noreferrer')}>
          Open Razorpay payment page <ArrowRight size={16} />
        </button>
        <div className="empty-state-hint">
          <CheckCircle2 size={15} />
          <span>Messages are delivered to this demo app automatically.</span>
        </div>
      </div>
    </div>
  );
}

export default function InboxPage({
  account,
  accounts,
  channel,
  inboxes,
  markMessagesRead,
  setAccount,
  setInboxRefresh,
}) {
  const messages = inboxes[channel] || [];
  useEffect(() => {
    if (channel === 'Email' || !messages.length) return;
    const unreadByAccount = new Map();
    messages.forEach((message) => {
      if (message.isRead || message.readAt || !message.recipientAddress) return;
      const accountMessages = unreadByAccount.get(message.recipientAddress) || [];
      accountMessages.push(message._id);
      unreadByAccount.set(message.recipientAddress, accountMessages);
    });
    unreadByAccount.forEach((messageIds, recipientAddress) =>
      markMessagesRead(messageIds, recipientAddress),
    );
  }, [channel, markMessagesRead, messages]);
  return (
    <div className="inbox-layout">
      <div className="inbox-head">
        <div className={'channel-logo ' + channel.toLowerCase()}>
          {channel === 'Email' ? (
            <Mail />
          ) : channel === 'SMS' ? (
            <Smartphone />
          ) : (
            <span className="mock-whatsapp-icon" role="img" aria-label="WhatsApp" />
          )}
        </div>
        <div>
          <h1>{channel} inbox</h1>
          <p>View notifications received by your demo accounts.</p>
        </div>
        <button className="inbox-refresh" onClick={() => setInboxRefresh((value) => value + 1)}>
          Refresh
        </button>
      </div>
      <div className={'inbox-card provider-card provider-' + channel.toLowerCase()}>
        <AccountBar {...{ account, accounts, channel, setAccount }} />
        {messages.length ? (
          channel === 'Email' ? (
            <GmailView
              key={account}
              messages={messages}
              account={account}
              onMessageRead={markMessagesRead}
            />
          ) : channel === 'WhatsApp' ? (
            <WhatsAppView messages={messages} account={account} />
          ) : (
            <MessagesView messages={messages} account={account} />
          )
        ) : (
          <EmptyInbox channel={channel} account={account} />
        )}
      </div>
      <div className="inbox-foot">
        <span>
          <CheckCheck size={15} /> Mock receiver · messages appear after notification dispatch
        </span>
        <span>Preview only</span>
      </div>
    </div>
  );
}
