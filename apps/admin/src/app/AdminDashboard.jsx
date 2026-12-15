/**
 * Admin Dashboard — Admin application shell.
 *
 * This module coordinates workspace navigation and session boundaries while keeping each page focused on its own task.
 */

import ParentsPage from '../pages/ParentsPage.jsx';
import OverviewPage from '../pages/OverviewPage.jsx';
import AutomationPage from '../pages/AutomationPage.jsx';
import NotificationsPage from '../pages/NotificationsPage.jsx';
import SimulatorPage from '../pages/SimulatorPage.jsx';
import UserGuidePage from '../pages/UserGuidePage.jsx';
import { useEffect, useRef, useState } from 'react';
import { NotificationBell, staffFetch } from '../auth.jsx';
import { ToastContext } from '../components/ToastContext.jsx';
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
  BookOpen,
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
  ClipboardList,
  PanelLeftClose,
  PanelLeftOpen,
  CircleCheck,
  CircleAlert,
} from 'lucide-react';
import {
  StudentsPage,
  OnboardingPage,
  OnboardingDetailPage,
  EngagementPage,
  AttentionPage,
  QuestionsPage,
  TemplatesPage,
  StudentDetail,
  CROManagementPage,
  CROProfilePage,
} from '../workspaces.jsx';
// This list drives visible navigation only. The backend still checks each
// endpoint's staff role and CRO assignment; hiding a menu item is not security.
const menu = [
  ['Overview', House],
  ['Students', UsersRound],
  ['Onboarding', ClipboardList],
  ['Parents', UserRound],
  ['CROs', UsersRound],
  ['Engagement', ChartNoAxesColumnIncreasing],
  ['Needs attention', TriangleAlert],
  ['Notifications', Bell],
  ['Automation', Settings],
  ['Questions', HelpCircle],
  ['Templates', Layers],
  ['Simulator', PlaySquare],
  ['User guide', BookOpen],
];
function Brand() {
  return (
    <div className="brand">
      <img
        src="/alcovia-horizontal.svg"
        alt="Alcovia"
        style={{
          width: 178,
          height: 60,
        }}
      />
    </div>
  );
}
function CroOverview({ data }) {
  if (!data) return <div className="card settings-card">Loading your assigned workspace…</div>;
  const stages = data.stages || [];
  return (
    <>
      <div className="stats">
        <div className="stat">
          <span className="stat-icon gold">
            <UsersRound />
          </span>
          <div>
            <b>{data.total}</b>
            <small>Assigned students</small>
          </div>
        </div>
        <div className="stat">
          <span className="stat-icon rose">
            <PlaySquare />
          </span>
          <div>
            <b>{data.onboarding}</b>
            <small>Onboarding</small>
          </div>
        </div>
        <div className="stat">
          <span className="stat-icon gold">
            <ChartNoAxesColumnIncreasing />
          </span>
          <div>
            <b>{data.active}</b>
            <small>Active students</small>
          </div>
        </div>
        <div className="stat">
          <span className="stat-icon rose">
            <TriangleAlert />
          </span>
          <div>
            <b>{data.attention}</b>
            <small>Needs attention</small>
          </div>
        </div>
      </div>
      <div className="workspace-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>My onboarding pipeline</h2>
              <p>Stage counts for families assigned to you.</p>
            </div>
          </div>
          {stages.length ? (
            stages.map((item, i) => (
              <div className="attention-line" key={item._id}>
                <span className={'person p' + (i % 5)}>{item.count}</span>
                <div>
                  <b>{item._id || 'Unspecified stage'}</b>
                  <small>Assigned students</small>
                </div>
              </div>
            ))
          ) : (
            <p className="muted">No assigned students yet.</p>
          )}
        </section>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Recently updated students</h2>
              <p>Your latest assigned onboarding records.</p>
            </div>
          </div>
          {data.students.slice(0, 6).map((student, i) => (
            <div className="attention-line" key={student._id}>
              <span className={'person p' + (i % 5)}>
                {(student.name || 'Student')
                  .split(' ')
                  .map((x) => x[0])
                  .join('')
                  .slice(0, 2)}
              </span>
              <div>
                <b>{student.name || 'Student'}</b>
                <small>
                  {student.parentName || 'Parent'} · {student.stage || 'Onboarding'}
                </small>
              </div>
            </div>
          ))}
          {!data.students.length && (
            <p className="muted">Your assigned students will appear here.</p>
          )}
        </section>
      </div>
    </>
  );
}
function AdminDashboard({ staff, onLogout }) {
  // Keep page-level data here so navigation between workspaces doesn't discard live updates.
  const [page, setPage] = useState('Overview'),
    [services, setServices] = useState({
      Email: true,
      SMS: true,
      WhatsApp: true,
    }),
    [modal, setModal] = useState(false),
    [croModal, setCroModal] = useState(false),
    [croSelected, setCroSelected] = useState(null),
    [croRevision, setCroRevision] = useState(0),
    [croSaving, setCroSaving] = useState(false),
    [croError, setCroError] = useState(''),
    [trialCros, setTrialCros] = useState([]),
    [trialCroLoading, setTrialCroLoading] = useState(false),
    [trialCroError, setTrialCroError] = useState(''),
    [croAutoAssignment, setCroAutoAssignment] = useState(true),
    [q, setQ] = useState(''),
    [selected, setSelected] = useState(null),
    [selectedOnboarding, setSelectedOnboarding] = useState(null),
    [records, setRecords] = useState([]),
    [overview, setOverview] = useState(null),
    [notifications, setNotifications] = useState([]),
    [parents, setParents] = useState([]),
    [croOverview, setCroOverview] = useState(null),
    [automation, setAutomation] = useState({
      quietHours: {
        start: '20:00',
        end: '08:00',
      },
      reminderIntervalHours: 4,
      maxReminders: 3,
      dailyStudyNudgeTime: '18:00',
      parentStudyFollowUpHours: 4,
      inactivityEscalationDays: 3,
      sessionReminderHours: 24,
      escalation:
        'Notify the assigned CRO after repeated missed study logs and include the last activity date.',
    }),
    [settingsSaving, setSettingsSaving] = useState(false),
    [settingsMessage, setSettingsMessage] = useState(''),
    [simulator, setSimulator] = useState(null),
    [simulatorBusy, setSimulatorBusy] = useState(false),
    [trialSubmitting, setTrialSubmitting] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const trialRequestRef = useRef(null),
    trialSubmittingRef = useRef(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const showToast = (title, description, type = 'success') => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ title, description, type });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  };
  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);
  useEffect(() => {
    if (!modal) return;
    // The trial form offers only enabled CROs, and ignores a request finishing after it closes.
    let active = true;
    setTrialCroLoading(true);
    setTrialCroError('');
    staffFetch('/api/admin/cros')
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Unable to load active CROs.');
        if (active) setTrialCros((result.cros || []).filter((cro) => cro.status === 'Active'));
      })
      .catch((error) => active && setTrialCroError(error.message))
      .finally(() => active && setTrialCroLoading(false));
    return () => {
      active = false;
    };
  }, [modal]);
  useEffect(() => {
    if (staff.role === 'cro') {
      // CROs load a scoped overview; admin-only workspaces are never requested from their session.
      const load = () =>
        staffFetch('/api/cro/dashboard')
          .then((r) => (r.ok ? r.json() : null))
          .then(setCroOverview)
          .catch(() => {});
      load();
      const timer = setInterval(load, 15000);
      return () => clearInterval(timer);
    }
    staffFetch('/api/admin/notifications')
      .then((r) => (r.ok ? r.json() : []))
      .then(setNotifications)
      .catch(() => {});
    staffFetch('/api/demo')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.students)) setRecords(d.students);
        if (d?.settings?.services)
          setServices({
            Email: d.settings.services.email.enabled,
            SMS: d.settings.services.sms.enabled,
            WhatsApp: d.settings.services.whatsapp.enabled,
          });
        if (d?.settings) setAutomation(d.settings);
      })
      .catch(() => {});
    const refreshOverview = () =>
      staffFetch('/api/admin/overview')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => data && setOverview(data))
        .catch(() => {});
    refreshOverview();
    const overviewTimer = setInterval(refreshOverview, 15000);
    return () => clearInterval(overviewTimer);
  }, [staff.role]);
  useEffect(() => {
    if (page !== 'Notifications') return;
    // The outbox changes as delivery workers run, so refresh only while this workspace is visible.
    let active = true;
    const load = () =>
      staffFetch('/api/admin/notifications')
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => {
          if (active) setNotifications(rows);
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [page]);
  useEffect(() => {
    if (page === 'Parents') {
      // Select the role-scoped endpoint before loading the directory.
      staffFetch(staff.role === 'cro' ? '/api/cro/parents' : '/api/admin/parents')
        .then((r) => (r.ok ? r.json() : []))
        .then(setParents)
        .catch(() => setParents([]));
    }
  }, [page]);
  useEffect(() => {
    if (page !== 'Simulator' || staff.role !== 'admin') return;
    // The simulator clock is a test tool and must never be exposed to CRO workspaces.
    let alive = true;
    const load = () =>
      staffFetch('/api/admin/simulator')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => alive && setSimulator(data))
        .catch(() => {});
    load();
    const timer = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [page, staff.role]);
  let visible = records.filter((student) =>
    [student.name, student.email, student.parentName, student.parentEmail].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(q.toLowerCase()),
    ),
  );
  const visibleMenu =
    staff.role === 'cro'
      ? menu.filter(([n]) =>
          ['Overview', 'Students', 'Parents', 'Needs attention', 'Engagement'].includes(n),
        )
      : menu;
  const openTrial = () => {
    // Reuse one idempotency key if the network response is lost and the user retries.
    if (!trialRequestRef.current)
      trialRequestRef.current = {
        key: crypto.randomUUID(),
        attempted: false,
      };
    setModal(true);
  };
  const closeTrial = () => {
    if (trialSubmittingRef.current) return;
    if (!trialRequestRef.current?.attempted) trialRequestRef.current = null;
    setModal(false);
  };
  const simulatorAction = async (action, payload = {}) => {
    setSimulatorBusy(true);
    try {
      const response = await staffFetch('/api/admin/simulator/' + action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body:
          action === 'advance'
            ? JSON.stringify({
                hours: 4,
              })
            : JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not update the simulator clock.');
      setSimulator(data);
      // A refresh failure must not turn a successful clock update into an error.
      try {
        const latest = await staffFetch('/api/admin/simulator');
        if (latest.ok) setSimulator(await latest.json());
      } catch {}
      showToast('Simulator updated', 'The simulation clock has been updated.');
      return true;
    } catch (error) {
      // The clock may have moved before a downstream scheduler failed.
      try {
        const latest = await staffFetch('/api/admin/simulator');
        if (latest.ok) setSimulator(await latest.json());
      } catch {}
      showToast('Could not update simulator', error.message, 'error');
      return false;
    } finally {
      setSimulatorBusy(false);
    }
  };
  const saveAutomation = async () => {
    // Send the complete settings document so the saved values stay consistent as one policy.
    setSettingsSaving(true);
    setSettingsMessage('');
    try {
      const response = await staffFetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          timezone: 'Asia/Kolkata',
          quietHours: automation.quietHours,
          reminderIntervalHours: Number(automation.reminderIntervalHours),
          maxReminders: Number(automation.maxReminders),
          dailyStudyNudgeTime: automation.dailyStudyNudgeTime,
          parentStudyFollowUpHours: Number(automation.parentStudyFollowUpHours),
          inactivityEscalationDays: Number(automation.inactivityEscalationDays),
          sessionReminderHours: Number(automation.sessionReminderHours),
          escalation: automation.escalation,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save automation settings.');
      setAutomation(data);
      setSettingsMessage('');
      showToast('Settings saved', 'Automation preferences are up to date.');
    } catch (error) {
      setSettingsMessage(error.message);
      showToast('Could not save settings', error.message, 'error');
    } finally {
      setSettingsSaving(false);
    }
  };
  const toggle = async (x) => {
    // The backend owns queue pause/resume state; update the UI only from its confirmed response.
    const channel = x.toLowerCase();
    try {
      const r = await staffFetch(`/api/admin/services/${channel}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          enabled: !services[x],
        }),
      });
      const d = await r.json();
      if (r.ok)
        setServices({
          Email: d.services.email.enabled,
          SMS: d.services.sms.enabled,
          WhatsApp: d.services.whatsapp.enabled,
        });
      if (!r.ok) throw new Error(d.error || `Could not update ${x}.`);
      showToast(`${x} ${d.services[channel].enabled ? 'resumed' : 'paused'}`, `The ${x} notification service is ${d.services[channel].enabled ? 'running' : 'paused'}.`);
    } catch (error) {
      showToast(`Could not update ${x}`, error.message, 'error');
    }
  };
  const createTrial = async (e) => {
    e.preventDefault();
    if (trialSubmittingRef.current) return;
    trialSubmittingRef.current = true;
    setTrialSubmitting(true);
    // Keep the same request key across a retry to prevent duplicate trial families.
    const request =
      trialRequestRef.current ||
      (trialRequestRef.current = {
        key: crypto.randomUUID(),
        attempted: false,
      });
    request.attempted = true;
    const modal = e.currentTarget.closest('.modal');
    const [studentName, parentName, parentEmail, parentPhone] = [
      ...modal.querySelectorAll('input'),
    ].map((x) => x.value.trim());
    const cro = modal.querySelector('select').value;
    try {
      const r = await staffFetch('/api/admin/students/trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          idempotencyKey: request.key,
          studentName,
          cro,
          parent: {
            name: parentName,
            email: parentEmail,
            phone: parentPhone,
          },
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Unable to create the trial.');
      trialRequestRef.current = null;
      setModal(false);
      staffFetch('/api/demo')
        .then((x) => x.json())
        .then((d) =>
          setRecords(
            d.students.map((s) => [
              s.name,
              s.email || s.parentEmail,
              s.stage,
              s.cro,
              s.nextAction || 'Review onboarding',
            ]),
          ),
        );
      staffFetch('/api/admin/overview')
        .then((x) => (x.ok ? x.json() : null))
        .then((data) => data && setOverview(data));
      showToast('Trial created', 'The parent and student records are ready.');
    } catch (error) {
      showToast('Could not create trial', error.message, 'error');
    } finally {
      trialSubmittingRef.current = false;
      setTrialSubmitting(false);
    }
  };
  const createCro = async (event) => {
    event.preventDefault();
    setCroSaving(true);
    setCroError('');
    const [name, email, rawPhone, capacity] = [
      ...event.currentTarget.querySelectorAll('input'),
    ].map((input) => input.value.trim());
    const phone = rawPhone.startsWith('+91') ? rawPhone : `+91${rawPhone}`;
    try {
      const response = await staffFetch('/api/admin/cros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, capacity, autoAssignment: croAutoAssignment }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to add CRO.');
      setCroModal(false);
      setCroRevision((revision) => revision + 1);
      setPage('CROs');
      showToast('CRO added', 'The CRO can sign in with their work email.');
    } catch (error) {
      setCroError(error.message);
      showToast('Could not add CRO', error.message, 'error');
    } finally {
      setCroSaving(false);
    }
  };
  const pageProps = {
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
    showToast,
    simulator,
    setSimulator,
    simulatorBusy,
    setSimulatorBusy,
    trialSubmitting,
    setTrialSubmitting,
    trialRequestRef,
    trialSubmittingRef,
    visible,
    overview,
    visibleMenu,
    openTrial,
    closeTrial,
    simulatorAction,
    saveAutomation,
    toggle,
    createTrial,
  };
  // Detail screens remain anchored to their parent section in the sidebar.
  const activeMenuPage = page === 'Student details'
    ? 'Students'
    : page === 'Onboarding details'
      ? 'Onboarding'
      : page === 'CRO profile'
        ? 'CROs'
        : page;
  return (
    <ToastContext.Provider value={showToast}>
    <div className={`admin-app${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
      <div className="admin-toast-viewport" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className={`admin-toast ${toast.type}`} role="status">
            {toast.type === 'error' ? <CircleAlert size={19} /> : <CircleCheck size={19} />}
            <div>
              <b>{toast.title}</b>
              <span>{toast.description}</span>
            </div>
            <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}>
              <X size={16} />
            </button>
          </div>
        )}
      </div>
      <aside className="sidebar" aria-label="Admin navigation">
        <Brand />
        <div className="workspace-row">
          <div className="workspace">
            WORKSPACE <span>ALCOVIA LAUNCHPAD</span>
          </div>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>
        <nav>
          {visibleMenu.map(([n, I]) => (
            <button
              key={n}
              title={n}
              aria-label={n}
              className={activeMenuPage === n ? 'active' : ''}
              onClick={() => setPage(n)}
            >
              <I size={19} />
              <span className="sidebar-label">{n}</span>
              {n === 'Needs attention' && (
                <em>
                  {staff.role === 'cro' ? croOverview?.attention || 0 : overview?.attention || 0}
                </em>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-avatar">
            {staff.name
              .split(' ')
              .map((x) => x[0])
              .join('')
              .slice(0, 2)}
          </div>
          <div>
            <b>{staff.name}</b>
            <small>{staff.role === 'cro' ? 'Customer Relations Officer' : 'Administrator'}</small>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            {staff.role === 'cro' ? 'CRO' : 'Admin'} <span>›</span> <b>{page}</b>
          </div>
          <div className="topright">
            <NotificationBell role={staff.role} />
            <div className="profile">
              <div className="user-avatar">
                {staff.name
                  .split(' ')
                  .map((x) => x[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <b>{staff.name}</b>
              <button className="staff-signout" onClick={onLogout}>
                Sign out
              </button>
            </div>
          </div>
        </header>
        <div className="page-wrap">
          {page !== 'Questions' && (
            <div className="page-heading">
              <div>
                <h1>
                  {page === 'Overview'
                    ? staff.role === 'cro'
                      ? 'My Overview'
                      : 'Admin Overview'
                    : page === 'CROs'
                      ? 'CRO Management'
                      : page === 'CRO profile'
                        ? 'CRO Profile'
                        : page === 'Templates'
                          ? 'Message Templates Editor'
                          : page}
                </h1>
                <p>
                  {page === 'Overview'
                    ? staff.role === 'cro'
                      ? 'A live view of your assigned students and onboarding pipeline.'
                      : 'A real-time view of students, onboarding, engagement and next actions.'
                    : page === 'CROs'
                      ? 'Manage Customer Relations Officers and student assignments.'
                      : page === 'CRO profile'
                        ? 'Manage CRO workload, students and escalations.'
                        : `Manage ${page.toLowerCase()} across your student onboarding pipeline.`}
                </p>
              </div>
              {staff.role === 'admin' &&
                (page === 'CROs' || page === 'Overview' || page === 'Students') && (
                  <button
                    className="grant"
                    onClick={() => (page === 'CROs' ? setCroModal(true) : openTrial())}
                  >
                    <Plus size={20} />
                    {page === 'CROs' ? 'Add CRO' : 'Onboard Student'}
                  </button>
                )}
            </div>
          )}
          {page === 'Parents' ? (
            <ParentsPage {...pageProps} />
          ) : page === 'Overview' && staff.role === 'cro' ? (
            <CroOverview data={croOverview} />
          ) : page === 'Overview' ? (
            <OverviewPage {...pageProps} />
          ) : page === 'Automation' ? (
            <AutomationPage {...pageProps} />
          ) : page === 'Notifications' ? (
            <NotificationsPage {...pageProps} />
          ) : page === 'Simulator' ? (
            <SimulatorPage {...pageProps} />
          ) : page === 'CROs' ? (
            <CROManagementPage
              revision={croRevision}
              onSelect={(cro) => {
                setCroSelected(cro);
                setPage('CRO profile');
              }}
            />
          ) : page === 'CRO profile' ? (
            <CROProfilePage
              cro={croSelected}
              onBack={() => setPage('CROs')}
              onSelectStudent={(student) => {
                if (!student?._id) return;
                setSelected(student);
                setPage('Student details');
              }}
            />
          ) : page === 'Students' ? (
            <StudentsPage
              isCro={staff.role === 'cro'}
              onSelect={(name) => {
                setSelected(name);
                setPage('Student details');
              }}
            />
          ) : page === 'Onboarding' ? (
            <OnboardingPage
              onSelect={(record) => {
                setSelectedOnboarding(record);
                setPage('Onboarding details');
              }}
            />
          ) : page === 'Onboarding details' ? (
            <OnboardingDetailPage
              record={selectedOnboarding}
              onBack={() => setPage('Onboarding')}
            />
          ) : page === 'Engagement' ? (
            <EngagementPage isCro={staff.role === 'cro'} />
          ) : page === 'Needs attention' ? (
            <AttentionPage isCro={staff.role === 'cro'} />
          ) : page === 'Questions' ? (
            <QuestionsPage />
          ) : page === 'Templates' ? (
            <TemplatesPage />
          ) : page === 'User guide' ? (
            <UserGuidePage />
          ) : page === 'Student details' ? (
            <StudentDetail
              isCro={staff.role === 'cro'}
              student={selected}
              onBack={() => setPage('Students')}
            />
          ) : (
            <div className="card settings-card">
              <div className="card-head">
                <div>
                  <h2>Page unavailable</h2>
                  <p>This Admin page is not available in your workspace.</p>
                </div>
              </div>
              <button className="filter" onClick={() => setPage('Overview')}>
                Back to overview
              </button>
            </div>
          )}
        </div>
      </main>
      {modal && (
        <div className="overlay" onClick={closeTrial}>
          <form
            className="modal trial-modal"
            onSubmit={createTrial}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="trial-modal-eyebrow">TRIAL ONBOARDING</span>
                <h2>Onboard a student</h2>
                <p>Start a family’s onboarding without recording a payment.</p>
              </div>
              <button
                type="button"
                aria-label="Close onboarding form"
                onClick={closeTrial}
                disabled={trialSubmitting}
              >
                <X size={19} />
              </button>
            </div>
            <div className="trial-modal-fields">
              <label>
                Student name <span className="required-mark">*</span>
                <input required name="studentName" autoComplete="off" placeholder="e.g. Aarav Sharma" />
              </label>
              <label>
                Parent / guardian name <span className="required-mark">*</span>
                <input required name="parentName" autoComplete="name" placeholder="e.g. Meera Sharma" />
              </label>
              <label>
                Parent email <span className="required-mark">*</span>
                <input required name="parentEmail" type="email" autoComplete="email" placeholder="parent@example.com" />
              </label>
              <label>
                Parent mobile <span className="required-mark">*</span>
                <input
                  required
                  name="parentPhone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  pattern="(?:\\+91[\\s-]?)?[6-9][0-9]{9}"
                  title="Enter a valid Indian mobile number."
                  placeholder="+91 98765 43210"
                />
              </label>
              <label className="trial-cro-field">
                Assign CRO <span className="required-mark">*</span>
                <select name="cro" required disabled={trialCroLoading || !trialCros.length}>
                  {trialCroLoading ? (
                    <option value="">Loading active CROs…</option>
                  ) : trialCros.length ? (
                    trialCros.map((cro) => (
                      <option key={cro._id} value={cro.name}>
                        {cro.name}
                      </option>
                    ))
                  ) : (
                    <option value="">No active CROs available</option>
                  )}
                </select>
              </label>
            </div>
            {trialCroError && <p className="form-error">{trialCroError}</p>}
            <div className="trial-modal-footer">
              <span>Parent onboarding link will be sent after creation.</span>
              <div>
                <button type="button" className="filter" onClick={closeTrial} disabled={trialSubmitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="grant"
                  disabled={trialSubmitting || trialCroLoading || !trialCros.length}
                >
                  <Plus size={16} />
                  {trialSubmitting ? 'Creating…' : 'Create trial'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {croModal && (
        <div className="overlay" onClick={() => setCroModal(false)}>
          <form
            className="modal cro-invite-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={createCro}
          >
            <div className="cro-modal-heading">
              <span className="cro-modal-icon"><UsersRound size={20} /></span>
              <div>
                <h2>Add CRO</h2>
                <p>Invite a Customer Relations Officer to Alcovia.</p>
              </div>
              <button type="button" onClick={() => setCroModal(false)} aria-label="Close" className="cro-modal-close">
                <X size={20} />
              </button>
            </div>
            {croError && <p className="form-error">{croError}</p>}
            <div className="cro-field-grid">
              <label>
                Full name
                <input required placeholder="e.g. Kavita Desai" autoComplete="name" />
              </label>
              <label>
                Work email
                <input required type="email" placeholder="name@example.com" autoComplete="email" />
              </label>
              <label>
                Mobile number
                <div className="cro-phone">
                  <span aria-label="Country code">🇮🇳 +91</span>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    pattern="[6-9][0-9]{9}"
                    placeholder="10-digit number"
                    autoComplete="tel-national"
                  />
                </div>
              </label>
              <label>
                Student capacity
                <input required type="number" min="1" defaultValue="40" />
              </label>
            </div>
            <div className="cro-auto-setting">
              <div>
                <strong>Automatic student assignment</strong>
                <span>Balance new students across available CROs.</span>
              </div>
              <button
                type="button"
                className={'cro-toggle ' + (croAutoAssignment ? 'on' : '')}
                role="switch"
                aria-checked={croAutoAssignment}
                aria-label="Enable automatic student assignment"
                onClick={() => setCroAutoAssignment((enabled) => !enabled)}
              >
                <i />
              </button>
            </div>
            <div className="cro-email-note">
              <Mail />
              <span><strong>Secure sign-in</strong><small>CROs access the workspace using a one-time code sent to their work email.</small></span>
            </div>
            <div className="cro-modal-actions">
              <button type="button" className="filter" onClick={() => setCroModal(false)}>
                Cancel
              </button>
              <button className="grant" type="submit" disabled={croSaving}>
                <Plus size={17} /> {croSaving ? 'Saving…' : 'Add CRO'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
    </ToastContext.Provider>
  );
}
export default AdminDashboard;
