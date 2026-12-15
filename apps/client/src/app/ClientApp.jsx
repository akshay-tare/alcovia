/**
 * Client App — client application shell.
 *
 * This module resolves public, secure-link, and signed-in experiences while preserving their different access requirements.
 */

import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  House,
  ChartNoAxesColumnIncreasing,
  UsersRound,
  UserRound,
  BookOpen,
  CalendarDays,
  CircleCheck,
  Plus,
  Star,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LogOut,
  Smartphone,
  Mail,
  CheckCircle2,
  Flame,
  Target,
} from 'lucide-react';
import { routeByView, viewByRoute } from '../shared/constants/routes.js';
import { apiRequest, istDayKey } from '../shared/services/api.js';
import Brand from '../shared/components/Brand.jsx';
import FlowProgress from '../shared/components/FlowProgress.jsx';
import ParentOnboardingForm from '../features/onboarding/pages/ParentOnboardingForm.jsx';
import ClientScreens from './ClientRouteView.jsx';
const nationalMobile = (value) => {
  // Compare national numbers consistently whether an API value includes India's country code or not.
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
};
function App() {
  // The URL chooses the current screen; React state advances steps without changing secure-link URLs.
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname.endsWith('/') ? location.pathname : `${location.pathname}/`;
  const [view, setView] = useState(() => viewByRoute[pathname] || 'Today');
  const [otp, setOtp] = useState(''),
    [loginRole, setLoginRole] = useState(
      () => sessionStorage.getItem('alcovia:login-role') || 'student',
    ),
    [saved, setSavedState] = useState(() => sessionStorage.getItem('alcovia:saved') === 'true'),
    [draft, setDraft] = useState(() =>
      Object.fromEntries(
        [
          'Parent Name',
          'Parent Email',
          'Relationship',
          'Student Name',
          'Grade',
          'Student Mobile',
          'Login Mobile',
        ].map((key) => [key, sessionStorage.getItem('alcovia:' + key) || '']),
      ),
    );
  const [parentOtp, setParentOtp] = useState(''),
    [parentPhone, setParentPhone] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [appAccessLoading, setAppAccessLoading] = useState(() => pathname === '/app-access/'),
    [dashboard, setDashboard] = useState(null),
    [parentDashboard, setParentDashboard] = useState(null),
    [studentSessions, setStudentSessions] = useState([]),
    [questionNode, setQuestionNode] = useState(null),
    [questionAnswer, setQuestionAnswer] = useState('');
  const setSaved = (value) => {
    setSavedState(value);
    sessionStorage.setItem('alcovia:saved', String(value));
  };
  const signOutStudent = () => {
    // Clear only student credentials and return to the public login route.
    sessionStorage.removeItem('alcovia:auth-token');
    sessionStorage.removeItem('alcovia:app-access-token');
    setDashboard(null);
    setStudentSessions([]);
    setView('Student sign in');
    navigate('/login/', { replace: true });
  };
  const signOutParent = () => {
    sessionStorage.removeItem('alcovia:parent-auth-token');
    sessionStorage.removeItem('alcovia:app-access-token');
    setParentDashboard(null);
    sessionStorage.setItem('alcovia:login-role', 'parent');
    setLoginRole('parent');
    navigate('/login/', { replace: true });
  };
  const nav = [
    ['Today', House],
    ['Progress', ChartNoAxesColumnIncreasing],
    ['Mentors', UsersRound],
    ['Account', UserRound],
  ];
  const parentFlow = [
    'Parent verify',
    'Parent info',
    'Student details',
    'Download app',
    'Link expired',
    'Link requested',
  ];
  const loginFlow = ['Student sign in', 'OTP verification'];
  const parentViews = ['Parent home', 'Parent students', 'Parent schedule', 'Parent account'];
  const studentFlow = ['Exam selection', 'Exam question', 'Interests', 'Question flow', 'Complete'];
  const pick = (v) => {
    if (view === 'App access' && v === 'Student sign in') {
      // Keep the verified role, phone and access token for OTP on a new device.
      setError('');
      setView(v);
      navigate('/login/', { replace: true });
      return;
    }
    // Multi-step onboarding and first-login journeys stay on their entry URL by design.
    if (parentFlow.includes(view) && parentFlow.includes(v)) {
      setView(v);
      return;
    }
    if (
      (studentFlow.includes(view) && studentFlow.includes(v)) ||
      (loginFlow.includes(view) && loginFlow.includes(v))
    ) {
      setView(v);
      return;
    }
    navigate(routeByView[v] || '/');
  };
  useEffect(() => {
    const routedView = viewByRoute[pathname];
    if (routedView) setView(routedView);
  }, [pathname]);
  useEffect(() => {
    const routedView = viewByRoute[pathname];
    if (routedView && routedView !== view) return;
    // Keep each multi-step flow on its canonical public path. Step changes are
    // React state only, so secure onboarding tokens remain in the URL throughout.
    const canonical = parentFlow.includes(view)
      ? '/parent-onboarding/'
      : loginFlow.includes(view)
        ? '/login/'
        : studentFlow.includes(view)
          ? '/student-onboarding/'
          : null;
    const routeContext = parentFlow.includes(view) ? `${location.search}${location.hash}` : '';
    if (canonical && (pathname !== canonical || location.search || location.hash))
      navigate(`${canonical}${routeContext}`, { replace: true });
  }, [view, pathname, location.search, location.hash, navigate]);
  const onboardingToken = new URLSearchParams(window.location.search).get('token') || '';
  const appAccessToken = new URLSearchParams(location.search).get('token') || '';
  // The OTP grant stays in this tab and is checked against the link by the API.
  const onboardingHeaders = () => ({
    Authorization: sessionStorage.getItem('alcovia:onboarding-session')
      ? `Bearer ${sessionStorage.getItem('alcovia:onboarding-session')}`
      : '',
  });
  useEffect(() => {
    if (
      ![
        'Parent info',
        'Parent verify',
        'Student details',
        'Download app',
        'Link expired',
        'Link requested',
      ].includes(view)
    )
      return;
    if (!onboardingToken) {
      setView('Link expired');
      return;
    }
    let active = true;
    apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}`, {
      headers: onboardingHeaders(),
    })
      .then(async (result) => {
        if (!active) return;
        setParentPhone(result.parent.phone || '');
        sessionStorage.setItem('alcovia:Login Mobile', nationalMobile(result.parent.phone));
        setDraft((current) => ({
          ...current,
          'Parent Name': result.parent.name || '',
          'Parent Email': result.parent.email || '',
          'Login Mobile': nationalMobile(result.parent.phone),
          'Student Name': result.student.name || '',
          Grade: result.student.grade || '',
          'Student Mobile': result.student.phone || '',
        }));
        if (result.stage === 'App install' || result.stage === 'Active') {
          setView('Download app');
          return;
        }
        if (result.stage === 'Student details' && result.verified) {
          setView('Student details');
          return;
        }
        if (result.verified) {
          setView('Parent info');
          return;
        }
        setView('Parent verify');
        await apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}/otp/request`, {
          method: 'POST',
          body: '{}',
        });
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setView(err.status === 410 ? 'Link expired' : 'Parent verify');
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (view !== 'App access' || pathname !== '/app-access/') return;
    if (!appAccessToken) {
      setAppAccessLoading(false);
      return;
    }
    let active = true;
    const accessPath = `/api/auth/access/${encodeURIComponent(appAccessToken)}`;
    setAppAccessLoading(true);
    apiRequest(accessPath, { headers: { Authorization: '' } })
      .then(async (context) => {
        if (!active) return;
        setLoginRole(context.role);
        sessionStorage.setItem('alcovia:login-role', context.role);
        persist('Login Mobile', nationalMobile(context.phone));
        sessionStorage.setItem('alcovia:app-access-token', appAccessToken);
        setError('');
        const authKey =
          context.role === 'parent' ? 'alcovia:parent-auth-token' : 'alcovia:auth-token';
        const authToken = sessionStorage.getItem(authKey);
        if (!authToken) return;
        const validatedContext = await apiRequest(accessPath, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!validatedContext.authenticated) {
          sessionStorage.removeItem(authKey);
          return;
        }
        sessionStorage.removeItem('alcovia:app-access-token');
        if (context.role === 'parent') {
          const data = await apiRequest('/api/parent/dashboard');
          if (nationalMobile(data.parent?.phone) !== nationalMobile(context.phone)) return;
          if (!active) return;
          setParentDashboard(data);
          setAppAccessLoading(false);
          setView('Parent home');
          return;
        }
        const data = await apiRequest('/api/student/question-flow');
        if (!active) return;
        setQuestionNode(data.question || null);
        setQuestionAnswer(
          data.question?.answerType === 'multi' ? [] : data.answers?.[data.question?.id] || '',
        );
        if (data.completed) {
          setDashboard(await apiRequest('/api/student/dashboard'));
          setAppAccessLoading(false);
          setView('Today');
        } else {
          setAppAccessLoading(false);
          setView('Question flow');
        }
      })
      .catch((err) => {
        if (active) {
          if (err.status === 410) sessionStorage.removeItem('alcovia:app-access-token');
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) setAppAccessLoading(false);
      });
    return () => {
      active = false;
    };
  }, [view, pathname, appAccessToken]);
  const privateViews = ['Today', 'Progress', 'Mentors', 'Account', 'Study log', ...parentViews];
  const studentOnboardingViews = studentFlow;
  useEffect(() => {
    if (!privateViews.includes(view) && !studentOnboardingViews.includes(view)) return;
    const parentView = parentViews.includes(view),
      sessionKey = parentView ? 'alcovia:parent-auth-token' : 'alcovia:auth-token';
    if (!sessionStorage.getItem(sessionKey)) {
      navigate('/login/', { replace: true });
      return;
    }
    if (studentOnboardingViews.includes(view)) return;
    apiRequest(parentView ? '/api/parent/dashboard' : '/api/student/dashboard')
      .then(parentView ? setParentDashboard : setDashboard)
      .catch(() => {
        sessionStorage.removeItem(sessionKey);
        navigate('/login/', { replace: true });
      });
  }, [view]);
  useEffect(() => {
    if (!['Today', 'Mentors'].includes(view) || !sessionStorage.getItem('alcovia:auth-token'))
      return;
    let active = true;
    apiRequest('/api/student/sessions')
      .then((rows) => {
        if (active) setStudentSessions(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [view]);
  const next = (v) => (e) => {
    e.preventDefault();
    pick(v);
  };
  const heading = (title) => <h1>{title}</h1>;
  const card = (children, cls = 'panel', key) => (
    <section key={key} className={cls}>
      {children}
    </section>
  );
  const stored = (key) => draft[key] || '';
  const renewParentVerification = async (err) => {
    if (err.status !== 403) return false;
    sessionStorage.removeItem('alcovia:onboarding-session');
    setView('Parent verify');
    await resendParentOtp();
    return true;
  };
  const persist = (key, value) => {
    sessionStorage.setItem('alcovia:' + key, value);
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  };
  const loadQuestionFlow = async () => {
    // The backend selects the currently published flow and resumes from saved answers.
    const data = await apiRequest('/api/student/question-flow');
    setQuestionNode(data.question || null);
    setQuestionAnswer(
      data.question?.answerType === 'multi' ? [] : data.answers?.[data.question?.id] || '',
    );
    setView(data.completed ? 'Today' : 'Question flow');
  };
  const submitQuestionAnswer = async () => {
    // Store each response immediately so a refresh or later login resumes at the correct branch.
    if (!questionNode) return;
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/student/question-flow/answer', {
        method: 'POST',
        body: JSON.stringify({
          nodeId: questionNode.id,
          answer: questionNode.type === 'message' ? true : questionAnswer,
        }),
      });
      setQuestionNode(data.question || null);
      setQuestionAnswer(
        data.question?.answerType === 'multi' ? [] : data.answers?.[data.question?.id] || '',
      );
      setView(data.completed ? 'Complete' : 'Question flow');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (
      !['Student sign in', 'Question flow'].includes(view) ||
      !sessionStorage.getItem('alcovia:auth-token')
    )
      return;
    let alive = true;
    apiRequest('/api/student/question-flow')
      .then((data) => {
        if (!alive) return;
        setQuestionNode(data.question || null);
        setQuestionAnswer(
          data.question?.answerType === 'multi' ? [] : data.answers?.[data.question?.id] || '',
        );
        setView(data.completed ? 'Today' : 'Question flow');
      })
      .catch(() => {
        if (!alive) return;
        sessionStorage.removeItem('alcovia:auth-token');
        navigate('/login/', { replace: true });
      });
    return () => {
      alive = false;
    };
  }, [view]);
  const submitParent = async (e) => {
    // Parent details are submitted before student details, matching the server's staged onboarding state.
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}/parent`, {
        method: 'POST',
        headers: onboardingHeaders(),
        body: JSON.stringify({
          name: stored('Parent Name'),
          email: stored('Parent Email'),
          relationship: stored('Relationship'),
        }),
      });
      setView('Student details');
    } catch (err) {
      if (!(await renewParentVerification(err))) setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const submitStudent = async (e) => {
    // Completing the parent form creates app-access links for both family members on the backend.
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest(
        `/api/onboarding/${encodeURIComponent(onboardingToken)}/student`,
        {
          method: 'POST',
          headers: onboardingHeaders(),
          body: JSON.stringify({
            name: stored('Student Name'),
            grade: stored('Grade'),
            phone: stored('Student Mobile'),
            consent: true,
          }),
        },
      );
      sessionStorage.setItem('alcovia:parent-auth-token', result.parentSessionToken);
      sessionStorage.removeItem('alcovia:onboarding-session');
      setView('Download app');
    } catch (err) {
      if (!(await renewParentVerification(err))) setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const verifyParentOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest(
        `/api/onboarding/${encodeURIComponent(onboardingToken)}/otp/verify`,
        {
          method: 'POST',
          body: JSON.stringify({
            code: parentOtp,
          }),
        },
      );
      sessionStorage.setItem('alcovia:onboarding-session', result.onboardingSessionToken);
      setView('Parent info');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const resendParentOtp = async () => {
    setError('');
    setBusy(true);
    try {
      await apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}/otp/request`, {
        method: 'POST',
        body: '{}',
      });
      setParentOtp('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const requestNewLink = async () => {
    setError('');
    setBusy(true);
    try {
      await apiRequest('/api/onboarding/link-request', {
        method: 'POST',
        body: JSON.stringify({
          token: onboardingToken,
        }),
      });
      setView('Link requested');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const requestStudentOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiRequest('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({
          phone: stored('Login Mobile'),
          role: loginRole,
          accessToken: sessionStorage.getItem('alcovia:app-access-token') || '',
        }),
      });
      setView('OTP verification');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const verifyStudentOtp = async (e) => {
    // First login may return the student to the published question flow before opening the app home.
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: stored('Login Mobile'),
          code: otp,
          role: loginRole,
          accessToken: sessionStorage.getItem('alcovia:app-access-token') || '',
        }),
      });
      sessionStorage.removeItem('alcovia:app-access-token');
      if (loginRole === 'parent') {
        // Parent OTP verification is sufficient to open the parent workspace;
        // student first-login setup is deliberately only entered for students.
        sessionStorage.setItem('alcovia:parent-auth-token', result.token);
        sessionStorage.removeItem('alcovia:auth-token');
        setOtp('');
        setView('Parent home');
        return;
      }
      sessionStorage.setItem('alcovia:auth-token', result.token);
      setDashboard({
        student: result.student,
        logs: [],
      });
      await loadQuestionFlow();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const saveStudentSetup = async () => {
    setError('');
    setBusy(true);
    try {
      await apiRequest('/api/student/setup', {
        method: 'PATCH',
        body: JSON.stringify({
          examPreparation: stored('Exam prep') === 'Yes',
          exam: stored('Exam prep') === 'Yes' ? stored('Exam') : '',
          interests: ['Business', 'Coding', 'Music', 'Art'].filter(
            (x) => stored('Interest:' + x) === 'true',
          ),
        }),
      });
      setView('Complete');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const saveStudyLog = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const subject = e.currentTarget.elements.subject.value,
        activity = e.currentTarget.elements.activity.value,
        minutes = Number(e.currentTarget.elements.minutes.value);
      await apiRequest('/api/student/logs', {
        method: 'POST',
        body: JSON.stringify({
          subject,
          activity,
          minutes,
        }),
      });
      setSaved(true);
      const updated = await apiRequest('/api/student/dashboard');
      setDashboard(updated);
    } catch (err) {
      setError(err.message);
    }
  };
  const onboardingHeader = (items, active, withAvatar = false) => (
    <>
      <header className="onboard-header">
        {view === 'Interests' && (
          <button className="back" onClick={() => pick('Exam question')}>
            <ChevronLeft />
          </button>
        )}
        <Brand />
        {withAvatar && <div className="avatar">AS</div>}
      </header>
      <FlowProgress items={items} active={active} />
    </>
  );
  const continueOnWeb = async () => {
    // Reuse a valid parent session on this device; otherwise carry role and phone into normal OTP login.
    const phone = stored('Login Mobile') || nationalMobile(parentPhone);
    sessionStorage.removeItem('alcovia:app-access-token');
    setLoginRole('parent');
    sessionStorage.setItem('alcovia:login-role', 'parent');
    persist('Login Mobile', phone);
    setOtp('');
    setError('');
    const token = sessionStorage.getItem('alcovia:parent-auth-token');
    if (token) {
      try {
        const data = await apiRequest('/api/parent/dashboard');
        if (nationalMobile(data.parent?.phone) === nationalMobile(phone)) {
          setParentDashboard(data);
          setView('Parent home');
          navigate('/parent/', { replace: true });
          return;
        }
      } catch {}
      sessionStorage.removeItem('alcovia:parent-auth-token');
    }
    navigate('/login/', { replace: true });
  };
  const parent = (
    <ParentOnboardingForm
      step={view}
      busy={busy}
      error={error}
      stored={stored}
      persist={persist}
      submitParent={submitParent}
      submitStudent={submitStudent}
    />
  );
  const screenContent = (
    <ClientScreens
      {...{
        busy,
        card,
        dashboard,
        error,
        heading,
        loginRole,
        onboardingHeader,
        continueOnWeb,
        appAccessLoading,
        appAccessToken,
        otp,
        parent,
        parentDashboard,
        onStudentMobileUpdated: (id, phone) =>
          setParentDashboard((current) => ({
            ...current,
            students: (current?.students || []).map((student) =>
              String(student._id) === String(id) ? { ...student, studentPhone: phone } : student,
            ),
          })),
        selectedParentStudentId: new URLSearchParams(location.search).get('student'),
        openParentStudent: (id) => navigate(`/parent/students/?student=${encodeURIComponent(id)}`),
        closeParentStudent: () => navigate('/parent/students/'),
        parentOtp,
        parentPhone,
        persist,
        pick,
        questionAnswer,
        questionNode,
        requestNewLink,
        requestStudentOtp,
        resendParentOtp,
        saveStudentSetup,
        saveStudyLog,
        signOutStudent,
        signOutParent,
        saved,
        setOtp,
        setLoginRole: (role) => {
          if (role !== sessionStorage.getItem('alcovia:login-role'))
            sessionStorage.removeItem('alcovia:app-access-token');
          sessionStorage.setItem('alcovia:login-role', role);
          setLoginRole(role);
        },
        setParentOtp,
        setQuestionAnswer,
        setSaved,
        stored,
        studentSessions,
        submitQuestionAnswer,
        verifyParentOtp,
        verifyStudentOtp,
        view,
      }}
    />
  );
  if (parentViews.includes(view))
    return (
      <div className="phone-shell parent-web-app">
        <div className="client-content">
          <header className="parent-app-header">
            <Brand />
            <button
              className="avatar parent-header-avatar"
              aria-label="Open parent profile"
              onClick={() => pick('Parent account')}
            >
              {(parentDashboard?.parent?.name || 'P')
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)}
            </button>
          </header>
          {screenContent}
        </div>
      </div>
    );
  const onboardingViews = [
    'Parent verify',
    'Parent info',
    'Student details',
    'Download app',
    'App access',
    'Link expired',
    'Link requested',
    'Student sign in',
    'OTP verification',
    'Exam selection',
    'Exam question',
    'Interests',
    'Question flow',
    'Complete',
  ];
  if (onboardingViews.includes(view))
    return view === 'Parent info' || view === 'Student details' ? parent : <>{screenContent}</>;
  return (
    <div className="phone-shell">
      <div className="client-content">
        <header>
          <Brand />
          <div className="avatar">AS</div>
        </header>
        {screenContent}
      </div>
      <nav className="bottom-nav">
        {nav.map(([n, I]) => (
          <button key={n} onClick={() => pick(n)} className={view === n ? 'selected' : ''}>
            <I />
            <span>{n}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
export default App;
