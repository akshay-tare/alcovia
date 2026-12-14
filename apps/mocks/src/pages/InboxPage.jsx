/**
 * Provider-style inbox previews for the local notification receivers.
 * Message content and account choices still come from the backend; only the
 * presentation changes to resemble the app that would normally receive it.
 */
import {
  Archive, ArrowLeft, ArrowRight, CheckCheck, ChevronDown, CircleHelp,
  Ellipsis, Inbox, Mail, MessageCircle, MoreVertical, Paperclip, Plus,
  Search, Send, Settings, Smartphone, Smile, Star, Trash2, Video,
} from 'lucide-react';

const formatTime = (value) => new Date(value).toLocaleTimeString([], {
  hour: 'numeric', minute: '2-digit',
});

function AccountBar({ account, accounts, channel, setAccount, setTab }) {
  return (
    <div className="account-bar">
      <div className="account-label">RECEIVER ACCOUNT</div>
      {accounts[channel].length ? (
        <select value={account} onChange={(event) => setAccount(event.target.value)}>
          {accounts[channel].map((item) => <option key={item._id} value={item.address}>{item.address}</option>)}
        </select>
      ) : (
        <div className="empty-account">No {channel === 'Email' ? 'email' : channel === 'SMS' ? 'mobile' : 'WhatsApp'} accounts yet <ChevronDown size={15} /></div>
      )}
      <button title="Open sales page to create a receiver account" onClick={() => setTab('Sales page')}><Plus size={16} /> Add account</button>
    </div>
  );
}

function MessageLink({ message }) {
  if (!message.actionUrl) return null;
  return <a className="provider-link" href={message.actionUrl}>Continue to Alcovia <ArrowRight size={14} /></a>;
}

function GmailView({ messages, account }) {
  const latest = messages[0];
  return (
    <section className="gmail-app" aria-label="Gmail inbox preview">
      <header className="gmail-topbar">
        <div className="gmail-wordmark"><span className="gmail-mark">M</span><span>Gmail</span></div>
        <div className="gmail-search"><Search size={19} /><span>Search mail</span><ChevronDown size={16} /></div>
        <div className="gmail-tools"><CircleHelp /><Settings /><span className="gmail-user">{account?.[0]?.toUpperCase() || 'A'}</span></div>
      </header>
      <div className="gmail-workspace">
        <aside className="gmail-rail">
          <button className="gmail-compose"><Plus size={18} /> Compose</button>
          <button className="active"><Inbox size={17} /> Inbox <b>{messages.length}</b></button>
          <button><Star size={17} /> Starred</button>
          <button><Mail size={17} /> Snoozed</button>
          <button><Send size={17} /> Sent</button>
          <button><Ellipsis size={17} /> More</button>
        </aside>
        <div className="gmail-reading">
          <div className="gmail-toolbar"><button aria-label="Back"><ArrowLeft /></button><button aria-label="Archive"><Archive /></button><button aria-label="Delete"><Trash2 /></button><span /> <small>{messages.length ? `1–${messages.length} of ${messages.length}` : 'No messages'}</small><button aria-label="More"><MoreVertical /></button></div>
          {messages.map((message, index) => (
            <article className="gmail-message" key={message._id}>
              <h2>{message.subject || 'Alcovia notification'}</h2>
              <div className="gmail-sender"><div className="gmail-avatar">{(message.from || 'A')[0].toUpperCase()}</div><div className="gmail-sender-meta"><b>{message.from || 'Alcovia'}</b><small>to {account} <ChevronDown size={13} /></small></div><time>{formatTime(message.createdAt)}</time><Star size={17} /><MoreVertical size={17} /></div>
              <div className="gmail-body"><p>{message.body}</p><MessageLink message={message} /></div>
              {index < messages.length - 1 && <div className="gmail-divider" />}
            </article>
          ))}
          {latest && <div className="gmail-reply"><button>Reply</button><button>Forward</button></div>}
        </div>
      </div>
    </section>
  );
}

function WhatsAppView({ messages }) {
  const ordered = [...messages].reverse();
  const sender = ordered[0]?.from || 'Alcovia';
  return (
    <section className="whatsapp-app" aria-label="WhatsApp inbox preview">
      <aside className="wa-list">
        <div className="wa-list-head"><h2>WhatsApp</h2><div><MessageCircle /><MoreVertical /></div></div>
        <div className="wa-search"><Search size={16} /><span>Search or start new chat</span></div>
        <div className="wa-chat-row selected"><div className="wa-avatar">A</div><div className="wa-chat-summary"><b>Alcovia</b><span>{ordered.at(-1)?.body || 'No messages yet'}</span></div><time>{ordered.length ? formatTime(ordered.at(-1).createdAt) : ''}</time></div>
      </aside>
      <div className="wa-thread">
        <header className="wa-header"><div className="wa-avatar">A</div><div><b>{sender}</b><small>business account</small></div><div className="wa-actions"><Video /><Search /><MoreVertical /></div></header>
        <div className="wa-wall">
          <div className="provider-date">TODAY</div>
          {ordered.map((message) => <article className="wa-bubble" key={message._id}><p>{message.body}</p><MessageLink message={message} /><small>{formatTime(message.createdAt)} <CheckCheck size={14} /></small></article>)}
          {!ordered.length && <p className="provider-empty">Messages from Alcovia will appear here.</p>}
        </div>
        <div className="wa-compose"><Smile /><span>This is a read-only demo inbox</span><Paperclip /><span className="wa-mic">●</span></div>
      </div>
    </section>
  );
}

function MessagesView({ messages, account }) {
  const ordered = [...messages].reverse();
  const sender = ordered[0]?.from || 'Alcovia';
  return (
    <section className="imessage-app" aria-label="Messages inbox preview">
      <aside className="imessage-list"><div className="imessage-list-top"><button>Edit</button><h2>Messages</h2><button className="new-message">＋</button></div><div className="imessage-search"><Search size={15} /> Search</div><div className="imessage-row selected"><div className="imessage-avatar">A</div><div><b>{sender}</b><span>{ordered.at(-1)?.body || 'No messages yet'}</span></div><time>{ordered.length ? formatTime(ordered.at(-1).createdAt) : ''}</time></div></aside>
      <div className="imessage-thread"><header className="imessage-header"><div className="imessage-avatar">A</div><b>{sender}</b><small>{account}</small></header><div className="imessage-wall"><div className="imessage-date">Today</div>{ordered.map((message) => <article className="imessage-bubble" key={message._id}><p>{message.body}</p><MessageLink message={message} /><time>{formatTime(message.createdAt)}</time></article>)}{!ordered.length && <p className="provider-empty">Messages from Alcovia will appear here.</p>}</div><div className="imessage-compose"><button>＋</button><span>Text Message • SMS</span><button className="imessage-send" aria-label="Send">↑</button></div></div>
    </section>
  );
}

function EmptyInbox({ channel, setTab }) {
  const Icon = channel === 'Email' ? Mail : channel === 'SMS' ? Smartphone : MessageCircle;
  return <div className="empty-inbox"><div className="empty-illustration"><Icon /></div><h2>Your {channel} inbox is empty</h2><p>Complete a successful checkout to create a demo account and receive the onboarding message here.</p><button onClick={() => setTab('Sales page')}>Open Razorpay sales page <ArrowRight size={16} /></button></div>;
}

export default function InboxPage({ account, accounts, channel, inboxes, setAccount, setInboxRefresh, setTab }) {
  const messages = inboxes[channel] || [];
  return (
    <div className="inbox-layout">
      <div className="inbox-head"><div className={'channel-logo ' + channel.toLowerCase()}>{channel === 'Email' ? <Mail /> : channel === 'SMS' ? <Smartphone /> : <MessageCircle />}</div><div><h1>{channel} inbox</h1><p>View notifications received by your demo accounts.</p></div><button className="inbox-refresh" onClick={() => setInboxRefresh((value) => value + 1)}>Refresh</button></div>
      <div className={'inbox-card provider-card provider-' + channel.toLowerCase()}><AccountBar {...{ account, accounts, channel, setAccount, setTab }} />{messages.length ? channel === 'Email' ? <GmailView messages={messages} account={account} /> : channel === 'WhatsApp' ? <WhatsAppView messages={messages} /> : <MessagesView messages={messages} account={account} /> : <EmptyInbox channel={channel} setTab={setTab} />}</div>
      <div className="inbox-foot"><span><CheckCheck size={15} /> Mock receiver · messages appear after notification dispatch</span><span>Preview only</span></div>
    </div>
  );
}
