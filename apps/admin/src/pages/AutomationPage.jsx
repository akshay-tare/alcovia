/**
 * Automation settings for reminder timing, escalation, and delivery channels.
 * Values are loaded from and saved to the backend's MongoDB configuration.
 */

import React from 'react';
import { Mail, MessageCircle, Smartphone } from 'lucide-react';

const serviceIcons = {
  Email: Mail,
  SMS: Smartphone,
  WhatsApp: MessageCircle,
};

export default function AutomationPage({
  services,
  automation,
  setAutomation,
  settingsSaving,
  settingsMessage,
  saveAutomation,
  toggle,
}) {
  // Treat each input as an immutable settings update so React sees nested configuration changes.
  const update = (key, value) =>
    setAutomation((current) => ({ ...current, [key]: value }));
  const updateQuietHours = (key, value) =>
    setAutomation((current) => ({
      ...current,
      quietHours: { ...current.quietHours, [key]: value },
    }));

  return (
    <div className="card settings-card automation-card">
      <div className="card-head automation-card-head">
        <div>
          <h2>Automation settings</h2>
          <p>Set reminder schedules, escalation rules, and delivery availability.</p>
        </div>
        <span className={settingsMessage.startsWith('Could') ? 'staff-error' : 'saved'}>
          {settingsSaving ? 'Saving…' : settingsMessage || 'Settings stored in MongoDB'}
        </span>
      </div>

      <div className="automation-grid">
        <section className="automation-group">
          <div className="automation-group-heading">
            <h3>Parent onboarding reminders</h3>
            <p>First links and OTPs send immediately. Follow-ups respect this IST window.</p>
          </div>
          <div className="automation-window-fields">
            <label>
              <span>Quiet hours start</span>
              <input
                type="time"
                value={automation.quietHours?.start || '20:00'}
                onChange={(event) => updateQuietHours('start', event.target.value)}
              />
            </label>
            <label>
              <span>Quiet hours end</span>
              <input
                type="time"
                value={automation.quietHours?.end || '08:00'}
                onChange={(event) => updateQuietHours('end', event.target.value)}
              />
            </label>
            <span className="automation-timezone">IST · Asia/Kolkata</span>
          </div>
          <div className="automation-inline-fields">
            <label>
              <span>Reminder interval</span>
              <select
                value={automation.reminderIntervalHours || 4}
                onChange={(event) => update('reminderIntervalHours', Number(event.target.value))}
              >
                <option value="1">Every hour</option>
                <option value="2">Every 2 hours</option>
                <option value="4">Every 4 hours</option>
                <option value="8">Every 8 hours</option>
                <option value="24">Every day</option>
              </select>
            </label>
            <label>
              <span>Maximum reminders</span>
              <select
                value={automation.maxReminders || 3}
                onChange={(event) => update('maxReminders', Number(event.target.value))}
              >
                <option value="2">2 reminders</option>
                <option value="3">3 reminders</option>
                <option value="4">4 reminders</option>
                <option value="5">5 reminders</option>
              </select>
            </label>
          </div>
        </section>

        <section className="automation-group">
          <div className="automation-group-heading">
            <h3>Study activity follow-ups</h3>
            <p>Choose when to nudge students and follow up with parents.</p>
          </div>
          <div className="automation-control-list">
            <label className="automation-control">
              <span>
                <b>Daily study nudge</b>
                <small>First reminder when today’s study log is missing.</small>
              </span>
              <input
                type="time"
                value={automation.dailyStudyNudgeTime || '18:00'}
                onChange={(event) => update('dailyStudyNudgeTime', event.target.value)}
              />
            </label>
            <label className="automation-control">
              <span>
                <b>Parent follow-up delay</b>
                <small>Wait after the student reminder before notifying the parent.</small>
              </span>
              <select
                value={automation.parentStudyFollowUpHours || 4}
                onChange={(event) => update('parentStudyFollowUpHours', Number(event.target.value))}
              >
                <option value="1">After 1 hour</option>
                <option value="2">After 2 hours</option>
                <option value="4">After 4 hours</option>
                <option value="8">After 8 hours</option>
                <option value="24">After 24 hours</option>
              </select>
            </label>
            <label className="automation-control">
              <span>
                <b>Inactivity escalation</b>
                <small>Missed study days before an in-app CRO alert.</small>
              </span>
              <select
                value={automation.inactivityEscalationDays || 3}
                onChange={(event) => update('inactivityEscalationDays', Number(event.target.value))}
              >
                <option value="2">2 days</option>
                <option value="3">3 days</option>
                <option value="5">5 days</option>
                <option value="7">7 days</option>
                <option value="14">14 days</option>
              </select>
            </label>
          </div>
        </section>

        <section className="automation-group">
          <div className="automation-group-heading">
            <h3>Sessions and escalation</h3>
            <p>Set session reminders and the instruction sent to the assigned CRO.</p>
          </div>
          <div className="automation-control-list">
            <label className="automation-control">
              <span>
                <b>Mentor session reminder</b>
                <small>Notify the student, parent, and CRO before a scheduled session.</small>
              </span>
              <select
                value={automation.sessionReminderHours ?? 24}
                onChange={(event) => update('sessionReminderHours', Number(event.target.value))}
              >
                <option value="0">At session time</option>
                <option value="1">1 hour before</option>
                <option value="4">4 hours before</option>
                <option value="24">24 hours before</option>
                <option value="48">48 hours before</option>
              </select>
            </label>
            <label className="automation-escalation-control">
              <span>
                <b>Escalation rule</b>
                <small>Shown to the assigned CRO after the final setup reminder.</small>
              </span>
              <input
                maxLength={500}
                value={automation.escalation || ''}
                onChange={(event) => update('escalation', event.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="automation-group automation-services-group">
          <div className="automation-group-heading">
            <h3>Notification services</h3>
            <p>Paused services hold their queues. Pending messages resume when enabled.</p>
          </div>
          <div className="automation-services">
            {Object.entries(services).map(([name, enabled]) => {
              const Icon = serviceIcons[name] || Mail;
              return (
                <div className="automation-service" key={name}>
                  <div className="channel-icon">
                    <Icon />
                  </div>
                  <div className="service-copy">
                    <b>{name}</b>
                    <small>{enabled ? 'Queue active' : 'Messages held in queue'}</small>
                  </div>
                  <span className={'service-status ' + (enabled ? 'on' : 'off')}>
                    {enabled ? 'Running' : 'Paused'}
                  </span>
                  <button
                    className={'toggle ' + (enabled ? 'on' : '')}
                    onClick={() => toggle(name)}
                    aria-label={`Toggle ${name}`}
                    aria-pressed={enabled}
                  >
                    <i />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="setting-footer automation-footer">
        <span>
          Follow-ups: {automation.reminderIntervalHours || 4}h interval ·{' '}
          {automation.maxReminders || 3} maximum
        </span>
        <button className="save" onClick={saveAutomation} disabled={settingsSaving}>
          {settingsSaving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}
