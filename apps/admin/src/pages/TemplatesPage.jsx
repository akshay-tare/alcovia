/**
 * Templates Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { Mail, MessageCircle, Search, Plus, MessageSquare } from 'lucide-react';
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
const channelInfo = {
  whatsapp: {
    label: 'WhatsApp',
    Icon: MessageCircle,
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
export function TemplatesPage() {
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
    setChannel(next.channels?.includes(channel) ? channel : next.channels?.[0] || 'whatsapp');
    setDirty(false);
  }, [selected]);
  React.useEffect(() => {
    if (current && !draft) setDraft(structuredClone(current));
  }, [current, draft]);
  const patchDraft = (update) => {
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
  const toggleChannel = (key) => {
    const has = draft.channels.includes(key);
    const next = has ? draft.channels.filter((x) => x !== key) : [...draft.channels, key];
    if (!next.length) return;
    patchDraft({
      channels: next,
      content: {
        ...draft.content,
        ...(!has
          ? {
              [key]: {
                subject: '',
                body: '',
              },
            }
          : {}),
      },
    });
    if (!has) setChannel(key);
  };
  const createNew = () => {
    const blank = {
      _id: '',
      name: '',
      description: '',
      channels: ['whatsapp'],
      content: {
        whatsapp: {
          subject: '',
          body: '',
        },
      },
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
    if (!draft.channels.some((key) => draft.content?.[key]?.body?.trim())) {
      setMessage('Add message text for a selected channel.');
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
    } catch (error) {
      setMessage(error.message);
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
              <span className={'template-list-icon ' + (item.channels?.[0] || 'whatsapp')}>
                {item.channels?.[0] === 'email' ? (
                  <Mail />
                ) : item.channels?.[0] === 'sms' ? (
                  <MessageSquare />
                ) : (
                  <MessageCircle />
                )}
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
        <div className="template-channel-tabs">
          {Object.entries(channelInfo).map(([key, { label, Icon: ChannelIcon }]) => (
            <button
              key={key}
              className={channel === key ? 'active' : ''}
              onClick={() => {
                if (!draft.channels.includes(key)) toggleChannel(key);
                else setChannel(key);
              }}
            >
              <ChannelIcon size={20} />
              {label}
              <span
                className={'template-channel-check ' + (draft?.channels?.includes(key) ? 'on' : '')}
              >
                {draft?.channels?.includes(key) ? '✓' : ''}
              </span>
            </button>
          ))}
        </div>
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
        <div className={'template-phone ' + (channel === 'email' ? 'email-preview' : '')}>
          <div className="phone-status">
            <span>9:41</span>
            <span>●●● ▰</span>
          </div>
          <div className="phone-chat-head">
            <span className="phone-back">‹</span>
            <span className="phone-brand">✦</span>
            <span className="phone-brand-copy">
              <b>
                {channel === 'email' ? 'Alcovia' : 'Alcovia School'} <i>✓</i>
              </b>
              <small>{channel === 'email' ? 'To: Priya Mehta' : 'Business Account'}</small>
            </span>
            <span>⋮</span>
          </div>
          {channel === 'email' && draft?.content?.email?.subject && (
            <div className="phone-email-subject">
              {draft.content.email.subject.replace(
                /{{\s*([\w.-]+)\s*}}/g,
                (_all, key) => templateSample[key] ?? `{${key}}`,
              )}
            </div>
          )}
          <div className="phone-date">Today</div>
          <div className="phone-bubble">
            {rendered || (
              <span className="phone-placeholder">Your message preview appears here.</span>
            )}
            <small>
              10:30 AM <b>✓✓</b>
            </small>
          </div>
          <div className="phone-input">
            <span>☻</span>
            <span>{channel === 'email' ? 'Reply' : 'Message'}</span>
            <span>⌁</span>
            <span>▣</span>
            <i>●</i>
          </div>
        </div>
        <div className="template-preview-caption">
          <Icon size={15} />
          {channelInfo[channel]?.label} preview · sample recipient
        </div>
      </section>
    </div>
  );
}
