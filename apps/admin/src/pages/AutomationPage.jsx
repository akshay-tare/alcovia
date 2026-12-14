/**
 * Automation Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import React from 'react';
import {
  House,
  UsersRound,
  UserRound,
  ChartNoAxesColumnIncreasing,
  TriangleAlert,
  Bell,
  Settings,
  HelpCircle,
  Layers,
  PlaySquare,
  Plus,
  Search,
  MoreHorizontal,
  ArrowUpRight,
  Mail,
  MessageCircle,
  Smartphone,
  Pause,
  Play,
  SlidersHorizontal,
  CalendarClock,
  RefreshCw,
  X,
} from 'lucide-react';

export default function AutomationPage(props) {
  const {
    staff,
    onLogout,
    page,
    setPage,
    services,
    setServices,
    modal,
    setModal,
    croModal,
    setCroModal,
    croSelected,
    setCroSelected,
    q,
    setQ,
    selected,
    setSelected,
    records,
    setRecords,
    notifications,
    setNotifications,
    parents,
    setParents,
    croOverview,
    setCroOverview,
    automation,
    setAutomation,
    settingsSaving,
    setSettingsSaving,
    settingsMessage,
    setSettingsMessage,
    simulator,
    setSimulator,
    simulatorBusy,
    setSimulatorBusy,
    trialSubmitting,
    setTrialSubmitting,
    trialRequestRef,
    trialSubmittingRef,
    visible,
    visibleMenu,
    openTrial,
    closeTrial,
    simulatorAction,
    saveAutomation,
    toggle,
    createTrial,
  } = props;
  return (
    <div className="card settings-card">
      <div className="card-head">
        <div>
          <h2>Automation settings</h2>
          <p>
            Configure parent and app setup follow-ups, quiet hours, escalation and service
            availability.
          </p>
        </div>
        <span className={settingsMessage.startsWith('Could') ? 'staff-error' : 'saved'}>
          {settingsSaving ? 'Saving…' : settingsMessage || 'Settings stored in MongoDB'}
        </span>
      </div>
      <div className="setting-row">
        <div>
          <b>Allowed notification window</b>
          <small>
            Initial onboarding and app links plus OTPs send immediately. Follow-up reminders wait
            until this IST window opens.
          </small>
        </div>
        <div className="time-input">
          <input
            type="time"
            value={automation.quietHours?.end || '08:00'}
            onChange={(e) =>
              setAutomation((current) => ({
                ...current,
                quietHours: {
                  ...current.quietHours,
                  end: e.target.value,
                },
              }))
            }
          />{' '}
          to{' '}
          <input
            type="time"
            value={automation.quietHours?.start || '20:00'}
            onChange={(e) =>
              setAutomation((current) => ({
                ...current,
                quietHours: {
                  ...current.quietHours,
                  start: e.target.value,
                },
              }))
            }
          />{' '}
          <span>IST · Asia/Kolkata</span>
        </div>
      </div>
      <div className="setting-row">
        <div>
          <b>Reminder interval</b>
          <small>Time between parent onboarding reminders.</small>
        </div>
        <select
          value={automation.reminderIntervalHours || 4}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              reminderIntervalHours: Number(e.target.value),
            }))
          }
        >
          <option value="2">Every 2 hours</option>
          <option value="4">Every 4 hours</option>
          <option value="8">Every 8 hours</option>
          <option value="24">Every day</option>
        </select>
      </div>
      <div className="setting-row">
        <div>
          <b>Maximum reminders</b>
          <small>
            After the final reminder, automated follow-ups stop for that onboarding stage.
          </small>
        </div>
        <select
          value={automation.maxReminders || 3}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              maxReminders: Number(e.target.value),
            }))
          }
        >
          <option value="2">2 reminders</option>
          <option value="3">3 reminders</option>
          <option value="4">4 reminders</option>
          <option value="5">5 reminders</option>
        </select>
      </div>
      <div className="setting-row">
        <div>
          <b>Daily study nudge time</b>
          <small>First reminder to the student when today's log is missing (IST).</small>
        </div>
        <input
          type="time"
          value={automation.dailyStudyNudgeTime || '18:00'}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              dailyStudyNudgeTime: e.target.value,
            }))
          }
        />
      </div>
      <div className="setting-row">
        <div>
          <b>Parent follow-up delay</b>
          <small>Wait this long after the student reminder before notifying the parent.</small>
        </div>
        <select
          value={automation.parentStudyFollowUpHours || 4}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              parentStudyFollowUpHours: Number(e.target.value),
            }))
          }
        >
          <option value="1">After 1 hour</option>
          <option value="2">After 2 hours</option>
          <option value="4">After 4 hours</option>
          <option value="8">After 8 hours</option>
          <option value="24">After 24 hours</option>
        </select>
      </div>
      <div className="setting-row">
        <div>
          <b>Escalate repeated inactivity</b>
          <small>Consecutive missed study days before an in-app CRO alert.</small>
        </div>
        <select
          value={automation.inactivityEscalationDays || 3}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              inactivityEscalationDays: Number(e.target.value),
            }))
          }
        >
          <option value="2">2 days</option>
          <option value="3">3 days</option>
          <option value="5">5 days</option>
          <option value="7">7 days</option>
          <option value="14">14 days</option>
        </select>
      </div>
      <div className="setting-row">
        <div>
          <b>Mentor session reminder</b>
          <small>
            Notify the student, parent and CRO before a scheduled class or mentor session.
          </small>
        </div>
        <select
          value={automation.sessionReminderHours ?? 24}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              sessionReminderHours: Number(e.target.value),
            }))
          }
        >
          <option value="0">At session time</option>
          <option value="1">1 hour before</option>
          <option value="4">4 hours before</option>
          <option value="24">24 hours before</option>
          <option value="48">48 hours before</option>
        </select>
      </div>
      <div className="setting-row">
        <div>
          <b>Escalation rule</b>
          <small>
            The assigned CRO is notified in the app after the final parent or app setup reminder.
          </small>
        </div>
        <input
          className="automation-escalation"
          maxLength={500}
          value={automation.escalation || ''}
          onChange={(e) =>
            setAutomation((current) => ({
              ...current,
              escalation: e.target.value,
            }))
          }
        />
      </div>
      <h3 className="section-title">Notification services</h3>
      <p className="muted">
        Pause a service to hold its queue. Pending messages resume when the service is enabled.
      </p>
      {Object.entries(services).map(([n, on]) => (
        <div className="service-row" key={n}>
          <div className="channel-icon">
            {n === 'Email' ? <Mail /> : n === 'SMS' ? <Smartphone /> : <MessageCircle />}
          </div>
          <div className="service-copy">
            <b>{n}</b>
            <small>
              {on ? 'Sending enabled · queue active' : 'Paused · messages held in queue'}
            </small>
          </div>
          <span className={'service-status ' + (on ? 'on' : 'off')}>
            {on ? 'Running' : 'Paused'}
          </span>
          <button
            className={'toggle ' + (on ? 'on' : '')}
            onClick={() => toggle(n)}
            aria-label={'Toggle ' + n}
          >
            <i />
          </button>
        </div>
      ))}
      <div className="setting-footer">
        <span>
          Quiet hours: {automation.quietHours?.start || '20:00'}–
          {automation.quietHours?.end || '08:00'} IST · interval:{' '}
          {automation.reminderIntervalHours || 4}h · maximum: {automation.maxReminders || 3}
        </span>
        <button className="save" onClick={saveAutomation} disabled={settingsSaving}>
          {settingsSaving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}
