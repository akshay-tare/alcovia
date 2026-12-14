/**
 * Templates Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { ToastContext } from '../components/ToastContext.jsx';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import {
  Archive,
  BadgeCheck,
  BatteryFull,
  CheckCheck,
  ChevronLeft,
  Forward,
  Inbox,
  Info,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Plus,
  Reply,
  Search,
  Signal,
  Smile,
  Star,
  Trash2,
  Video,
  Wifi,
} from 'lucide-react';
const templateSample = {
  parentName: 'Priya Mehta',
  studentName: 'Aarav Mehta',
  event: 'Parent-Teacher Meeting',
  date: '24 Jan 2025',
  time: '4:00 PM',
  amount: '12,500',
  link: 'https://alcovia.app/start',
  code: '482913',
  message: 'Please review the update',
};

function renderMessageWithLinks(value) {
  // Render URL placeholders as real links in the preview while leaving template text untouched.
  const parts = String(value || '').split(/(https?:\/\/[^\s<>()]+)/gi);
  return parts.map((part, index) => {
    if (!/^https?:\/\//i.test(part)) return part;

    const url = part.replace(/[.,!?;:]+$/, '');
    const trailingText = part.slice(url.length);
    return (
      <React.Fragment key={`${index}-${url}`}>
        <a className="template-preview-link" href={url} target="_blank" rel="noreferrer">{url}</a>
        {trailingText}
      </React.Fragment>
    );
  });
}

function GmailMark() {
  return (
    <svg className="gmail-mark-icon" viewBox="0 0 24 18" role="img" aria-label="Gmail">
      <rect x="2.5" y="2.5" width="19" height="13" rx="1.8" fill="#fff" stroke="#dadce0" />
      <path d="M3.2 4 12 10.2 20.8 4" fill="none" stroke="#EA4335" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M3.2 4v10.2" fill="none" stroke="#4285F4" strokeWidth="2.5" />
      <path d="M20.8 4v10.2" fill="none" stroke="#34A853" strokeWidth="2.5" />
      <path d="M3.2 14.2h3" fill="none" stroke="#FBBC04" strokeWidth="2.5" />
      <path d="M17.8 14.2h3" fill="none" stroke="#EA4335" strokeWidth="2.5" />
    </svg>
  );
}

// Reuse the WhatsApp brand path at the requested size across every template
// channel context so the handset stays aligned in tabs and preview captions.
function WhatsAppMark({ size = 16 }) {
  return (
    <svg
      className="whatsapp-brand-mark"
      width={size}
      height={size}
      viewBox={`0 0 ${faWhatsapp.icon[0]} ${faWhatsapp.icon[1]}`}
      role="img"
      aria-label="WhatsApp"
    >
      <path fill="currentColor" d={faWhatsapp.icon[4]} />
    </svg>
  );
}

const channelInfo = {
  whatsapp: {
    label: 'WhatsApp',
    Icon: WhatsAppMark,
  },
  sms: {
    label: 'SMS',
    Icon: MessageSquare,
  },
  email: {
    label: 'Email',
    Icon: Mail,
  },
};
const channelOrder = ['whatsapp', 'sms', 'email'];
const orderedChannels = (channels = []) =>
  [...channels].sort((a, b) => channelOrder.indexOf(a) - channelOrder.indexOf(b));
export function TemplatesPage() {
  const showToast = React.useContext(ToastContext);
  // Keep the selected template and working draft separate so edits are not mistaken for saved data.
  const [templates, setTemplates] = React.useState([]),
    [selected, setSelected] = React.useState(''),
    [channel, setChannel] = React.useState('whatsapp'),
    [query, setQuery] = React.useState(''),
    [draft, setDraft] = React.useState(null),
    [dirty, setDirty] = React.useState(false),
    [busy, setBusy] = React.useState(false),
    [message, setMessage] = React.useState('');
  const load = React.useCallback(async () => {
    const response = await staffFetch('/api/admin/templates');
    if (!response.ok) throw new Error('Could not load message templates.');
    const rows = await response.json();
    setTemplates(rows);
    setSelected((current) =>
      rows.some((row) => row._id === current) ? current : rows[0]?._id || '',
    );
    return rows;
  }, []);
  React.useEffect(() => {
    load().catch((error) => setMessage(error.message));
  }, [load]);
  const current = templates.find((item) => item._id === selected);
  React.useEffect(() => {
    if (!current) return;
    const next = structuredClone(current);
    setDraft(next);
    const availableChannels = orderedChannels(next.channels || []);
    setChannel(availableChannels.includes(channel) ? channel : availableChannels[0] || 'whatsapp');
    setDirty(false);
  }, [selected]);
  React.useEffect(() => {
    if (current && !draft) setDraft(structuredClone(current));
  }, [current, draft]);
  const patchDraft = (update) => {
    // Editing always creates a new local object; persistence happens only through Save.
    setDraft((value) => ({
      ...value,
      ...update,
    }));
    setDirty(true);
  };
  const setChannelContent = (key, value) =>
    patchDraft({
      content: {
        ...draft.content,
        [channel]: {
          ...(draft.content?.[channel] || {}),
          [key]: value,
        },
      },
    });
  const createNew = () => {
    // Channel availability is defined in the template configuration; the editor only edits each message draft.
    const blank = {
      _id: '',
      name: '',
      description: '',
      channels: [...channelOrder],
      content: Object.fromEntries(channelOrder.map((key) => [key, { subject: '', body: '' }])),
      active: true,
    };
    setTemplates((rows) => [blank, ...rows]);
    setSelected('');
    setDraft(blank);
    setChannel('whatsapp');
    setDirty(true);
    setMessage('');
  };
  const save = async (asNew) => {
    if (!draft?.name.trim()) {
      setMessage('Enter a template name.');
      return;
    }
    if (!draft.channels?.length) {
      setMessage('No channels are configured for this template.');
      return;
    }
    const missingChannel = draft.channels.find((key) => !draft.content?.[key]?.body?.trim());
    if (missingChannel) {
      // Each enabled channel has its own copy, so direct the editor to the first incomplete tab.
      setChannel(missingChannel);
      setMessage(`Add ${channelInfo[missingChannel]?.label || 'channel'} message text before saving.`);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const endpoint =
        asNew || !draft._id
          ? '/api/admin/templates'
          : `/api/admin/templates/${encodeURIComponent(draft._id)}`;
      const response = await staffFetch(endpoint, {
        method: asNew || !draft._id ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(draft),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to save template.');
      const rows = await load();
      setSelected(result._id);
      setDraft(result);
      setDirty(false);
      setMessage('Changes saved');
      showToast(asNew || !draft._id ? 'Template created' : 'Template saved', `${result.name} is ready to use.`);
    } catch (error) {
      setMessage(error.message);
      showToast('Could not save template', error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const filtered = templates.filter((item) =>
    `${item.name} ${item.description}`.toLowerCase().includes(query.toLowerCase()),
  );
  const rendered = String(draft?.content?.[channel]?.body || '').replace(
    /{{\s*([\w.-]+)\s*}}/g,
    (_all, key) => templateSample[key] ?? `{${key}}`,
  );
  const insertVariable = (key) => {
    setChannelContent('body', `${draft?.content?.[channel]?.body || ''}{{${key}}}`);
  };
  const Icon = channelInfo[channel]?.Icon || MessageCircle;
  return (
    <div className="template-editor">
      <section className="template-library">
        <div className="template-library-head">
          <h2>
            Templates <span>({templates.length})</span>
          </h2>
          <button onClick={createNew}>
            <Plus size={17} /> New Template
          </button>
        </div>
        <label className="template-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search templates..."
          />
        </label>
        <div className="template-list">
          {filtered.map((item) => (
            <button
              key={item._id || 'new'}
              className={'template-list-item ' + (selected === item._id ? 'selected' : '')}
              onClick={() => {
                setSelected(item._id);
                setMessage('');
              }}
            >
              <span className="template-list-channels" aria-label={`Channels: ${orderedChannels(item.channels || []).map((key) => channelInfo[key]?.label).filter(Boolean).join(', ') || 'none configured'}`}>
                {orderedChannels(item.channels || []).map((key) => {
                  const ChannelIcon = channelInfo[key]?.Icon;
                  if (!ChannelIcon) return null;
                  return (
                    <span className={'template-list-icon ' + key} key={key} title={channelInfo[key].label}>
                      <ChannelIcon />
                    </span>
                  );
                })}
              </span>
              <span className="template-list-copy">
                <b>{item.name || 'New template'}</b>
                <small>{item.description || 'Add a short description'}</small>
              </span>
              <span className="template-list-more">•••</span>
              {item.active === false && <i className="template-disabled">Paused</i>}
            </button>
          ))}
          {!filtered.length && (
            <p className="muted template-empty">No templates match this search.</p>
          )}
        </div>
      </section>
      <section className="template-composer">
        <label className="template-field">
          Template Name *
          <input
            value={draft?.name || ''}
            onChange={(event) =>
              patchDraft({
                name: event.target.value,
              })
            }
            placeholder="e.g. Parent Reminder"
          />
        </label>
        <label className="template-field template-description">
          Description
          <input
            value={draft?.description || ''}
            onChange={(event) =>
              patchDraft({
                description: event.target.value,
              })
            }
            placeholder="What this message is for"
          />
        </label>
        {draft?.channels?.length ? (
          <div className="template-channel-tabs" role="tablist" aria-label="Edit channel message" style={{ gridTemplateColumns: `repeat(${draft.channels.length}, minmax(0, 1fr))` }}>
            {orderedChannels(draft.channels).map((key) => {
              const { label, Icon: ChannelIcon } = channelInfo[key];
              return (
                <button key={key} type="button" role="tab" aria-selected={channel === key} className={channel === key ? 'active' : ''} onClick={() => setChannel(key)}>
                  <ChannelIcon size={17} />
                  {label}
                </button>
              );
            })}
          </div>
        ) : <div className="template-channel-config-note">No channels are configured for this template. Set available channels in the template configuration.</div>}
        {draft?.channels?.includes(channel) && <>
        {channel === 'email' && (
          <label className="template-field">
            Email Subject *
            <input
              value={draft?.content?.email?.subject || ''}
              onChange={(event) => setChannelContent('subject', event.target.value)}
              placeholder="Email subject"
            />
          </label>
        )}
        <div className="template-message-label">
          <b>Message Text *</b>
          <span>
            {(draft?.content?.[channel]?.body || '').length} /{' '}
            {channel === 'whatsapp' ? '1024' : '1600'}
          </span>
        </div>
        <textarea
          className="template-message-input"
          maxLength={channel === 'whatsapp' ? 1024 : 1600}
          value={draft?.content?.[channel]?.body || ''}
          onChange={(event) => setChannelContent('body', event.target.value)}
          placeholder="Write your message here..."
        />
        <div className="template-vars-title">Insert Variable</div>
        <div className="template-variable-list">
          {[
            ['parentName', 'Parent Name'],
            ['studentName', 'Student Name'],
            ['event', 'Event'],
            ['date', 'Date'],
            ['time', 'Time'],
            ['link', 'Link'],
            ['code', 'OTP'],
            ['message', 'Message'],
          ].map(([key, label]) => (
            <button key={key} onClick={() => insertVariable(key)}>
              {'{' + label + '}'}
            </button>
          ))}
        </div>
        </>}
        <div className="template-actions">
          <div className="template-action-status">
            {message && (
              <span className={message.includes('saved') ? 'success' : ''}>{message}</span>
            )}
            {draft?.active === false && <span> · Paused</span>}
          </div>
          <button
            className="template-cancel"
            onClick={() => {
              if (current) {
                setDraft(structuredClone(current));
                setDirty(false);
                setMessage('');
              } else createNew();
            }}
          >
            Cancel
          </button>
          <button className="template-save-new" onClick={() => save(true)} disabled={busy}>
            {busy ? 'Saving…' : 'Save as New'}
          </button>
          {current && (
            <button
              className="template-pause"
              onClick={() =>
                patchDraft({
                  active: !draft.active,
                })
              }
              disabled={busy}
            >
              {draft?.active === false ? 'Enable' : 'Pause'}
            </button>
          )}
          <button className="template-save" onClick={() => save(false)} disabled={busy || !dirty}>
            {busy ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </section>
      <section className="template-preview">
        <div className="template-preview-head">
          <h2>Message Preview</h2>
          <span title="Preview uses sample parent and student details">ⓘ</span>
        </div>
        {draft?.channels?.includes(channel) ? <>
        <div className={'template-phone preview-' + channel}>
          <div className="phone-status">
            <span>9:41</span>
            <span className="phone-status-icons"><Signal /><Wifi /><BatteryFull /></span>
          </div>
          {channel === 'email' ? (
            <div className="phone-gmail">
              <div className="gmail-mobile-top"><Menu size={17} /><b><GmailMark /> Gmail</b><Search className="gmail-search-icon" size={19} /><em>P</em></div>
              <div className="gmail-mobile-tools"><ChevronLeft /><Archive /><Trash2 /><MoreVertical /></div>
              <div className="gmail-mobile-subject">
                <h3>{(draft?.content?.email?.subject || 'Email subject preview').replace(/{{\s*([\w.-]+)\s*}}/g, (_all, key) => templateSample[key] ?? `{${key}}`)}</h3>
                <span>Inbox</span><Star />
              </div>
              <div className="gmail-mobile-sender"><b>A</b><span><strong>Alcovia</strong><small>to Priya Mehta　⌄</small></span><time>10:30 AM</time><MoreVertical /></div>
              <div className="gmail-mobile-body">{rendered ? renderMessageWithLinks(rendered) : <em>Your message preview appears here.</em>}</div>
              <div className="gmail-mobile-actions"><button><Reply /> Reply</button><button><Forward /> Forward</button></div>
              <div className="gmail-mobile-bottom"><Mail /><Inbox /><MoreVertical /></div>
            </div>
          ) : channel === 'whatsapp' ? (
            <div className="phone-whatsapp">
              <div className="wa-mobile-head"><ChevronLeft className="wa-mobile-back" /><img className="template-alcovia-avatar" src="/alcovia-mark.svg" alt="Alcovia" /><span className="wa-mobile-contact"><strong>Alcovia <BadgeCheck /></strong><small>Business account</small></span><Video /><Phone /><MoreVertical /></div>
              <div className="wa-mobile-wall"><span className="wa-mobile-date">TODAY</span><article className="wa-mobile-bubble">{rendered ? renderMessageWithLinks(rendered) : <em>Your message preview appears here.</em>}<small>10:30 AM <CheckCheck /></small></article></div>
              <div className="wa-mobile-compose"><Smile /><span>Message</span><Paperclip /><Mic /></div>
            </div>
          ) : (
            <div className="phone-imessage">
              <div className="imessage-mobile-head"><span><ChevronLeft /><small>Messages</small></span><img className="template-alcovia-avatar" src="/alcovia-mark.svg" alt="Alcovia" /><strong>Alcovia</strong><Info /></div>
              <div className="imessage-mobile-wall"><span>Today 10:30 AM</span><article>{rendered ? renderMessageWithLinks(rendered) : <em>Your message preview appears here.</em>}</article><small>Text Message • SMS</small></div>
              <div className="imessage-mobile-compose"><Plus /><span>Text Message • SMS</span><Mic /></div>
            </div>
          )}
        </div>
        <div className="template-preview-caption">
          <Icon size={15} />
          {channelInfo[channel]?.label} preview · sample recipient
        </div>
        </> : <div className="template-preview-empty">
          <strong>No channel preview yet</strong>
          <span>Enable a channel in the editor to preview its message here.</span>
        </div>}
      </section>
    </div>
  );
}
