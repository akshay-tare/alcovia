import React, { useEffect, useState } from 'react';
import {
  House,
  ChartNoAxesColumnIncreasing,
  UsersRound,
  UserRound,
  BookOpen,
  CalendarDays,
  CircleCheck,
  Plus,
  ArrowRight,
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
import { screens, routeByView, viewByRoute } from '../constants/routes.js';
import { apiRequest, istDayKey } from '../services/api.js';
import Brand from '../components/Brand.jsx';
import ClientScreens from '../pages/ClientScreens.jsx';
function App() {
  const pathname = window.location.pathname.endsWith('/')
    ? window.location.pathname
    : `${window.location.pathname}/`;
  const [view, setView] = useState(() => viewByRoute[pathname] || 'Today');
  const parentStep = view === 'Student details' ? 1 : 0;
  const [otp, setOtp] = useState(''),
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
    [dashboard, setDashboard] = useState(null),
    [parentDashboard, setParentDashboard] = useState(null),
    [studentSessions, setStudentSessions] = useState([]),
    [questionNode, setQuestionNode] = useState(null),
    [questionAnswer, setQuestionAnswer] = useState('');
  const setSaved = (value) => {
    setSavedState(value);
    sessionStorage.setItem('alcovia:saved', String(value));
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
  const studentFlow = [
    'Student sign in',
    'OTP verification',
    'Exam selection',
    'Exam question',
    'Interests',
    'Question flow',
    'Complete',
  ];
  const pick = (v) => {
    if (parentFlow.includes(view) && parentFlow.includes(v)) {
      setView(v);
      return;
    }
    if (studentFlow.includes(view) && studentFlow.includes(v)) {
      setView(v);
      return;
    }
    window.location.assign(routeByView[v] || '/');
  };
  useEffect(() => {
    const canonical = parentFlow.includes(view)
      ? '/parent-onboarding/'
      : studentFlow.includes(view)
        ? '/student-onboarding/'
        : null;
    if (canonical && pathname !== canonical)
      window.history.replaceState(
        null,
        '',
        `${canonical}${window.location.search}${window.location.hash}`,
      );
  }, []);
  const onboardingToken = new URLSearchParams(window.location.search).get('token') || '';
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
    apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}`)
      .then(async (result) => {
        if (!active) return;
        setParentPhone(result.parent.phone || '');
        setDraft((current) => ({
          ...current,
          'Parent Name': result.parent.name || '',
          'Parent Email': result.parent.email || '',
          'Student Name': result.student.name || '',
          Grade: result.student.grade || '',
          'Student Mobile': result.student.phone || '',
        }));
        if (result.stage === 'App install' || result.stage === 'Active') {
          if (!sessionStorage.getItem('alcovia:parent-auth-token')) {
            const session = await apiRequest(
              `/api/onboarding/${encodeURIComponent(onboardingToken)}/parent-session`,
              {
                method: 'POST',
                body: '{}',
              },
            );
            sessionStorage.setItem('alcovia:parent-auth-token', session.parentSessionToken);
          }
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
  const privateViews = ['Today', 'Progress', 'Mentors', 'Account', 'Study log', 'Parent home'];
  useEffect(() => {
    if (!privateViews.includes(view)) return;
    const parentView = view === 'Parent home',
      sessionKey = parentView ? 'alcovia:parent-auth-token' : 'alcovia:auth-token';
    if (!sessionStorage.getItem(sessionKey)) {
      window.location.replace('/student-onboarding/');
      return;
    }
    apiRequest(parentView ? '/api/parent/dashboard' : '/api/student/dashboard')
      .then(parentView ? setParentDashboard : setDashboard)
      .catch(() => {
        sessionStorage.removeItem(sessionKey);
        window.location.replace('/student-onboarding/');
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
  const persist = (key, value) => {
    sessionStorage.setItem('alcovia:' + key, value);
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  };
  const loadQuestionFlow = async () => {
    const data = await apiRequest('/api/student/question-flow');
    setQuestionNode(data.question || null);
    setQuestionAnswer(
      data.question?.answerType === 'multi' ? [] : data.answers?.[data.question?.id] || '',
    );
    setView(data.completed ? 'Complete' : 'Question flow');
  };
  const submitQuestionAnswer = async () => {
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
    if (view !== 'Student sign in' || !sessionStorage.getItem('alcovia:auth-token')) return;
    let alive = true;
    apiRequest('/api/student/question-flow')
      .then((data) => {
        if (!alive) return;
        setQuestionNode(data.question || null);
        setQuestionAnswer(
          data.question?.answerType === 'multi' ? [] : data.answers?.[data.question?.id] || '',
        );
        setView(data.completed ? 'Complete' : 'Question flow');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [view]);
  const submitParent = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}/parent`, {
        method: 'POST',
        body: JSON.stringify({
          name: stored('Parent Name'),
          email: stored('Parent Email'),
          relationship: stored('Relationship'),
        }),
      });
      setView('Student details');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const submitStudent = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest(
        `/api/onboarding/${encodeURIComponent(onboardingToken)}/student`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: stored('Student Name'),
            grade: stored('Grade'),
            phone: stored('Student Mobile'),
            consent: true,
          }),
        },
      );
      sessionStorage.setItem('alcovia:parent-auth-token', result.parentSessionToken);
      setView('Download app');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const verifyParentOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiRequest(`/api/onboarding/${encodeURIComponent(onboardingToken)}/otp/verify`, {
        method: 'POST',
        body: JSON.stringify({
          code: parentOtp,
        }),
      });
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
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: stored('Login Mobile'),
          code: otp,
        }),
      });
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
  const progress = (items, active) => (
    <div className="flow-progress">
      {items.map((item, i) => (
        <React.Fragment key={item}>
          <div className={'flow-step ' + (i < active ? 'done' : i === active ? 'active' : '')}>
            {i < active ? <span>✓</span> : <span>{i + 1}</span>}
            <small>{item}</small>
          </div>
          {i < items.length - 1 && <i className={i < active ? 'filled' : ''} />}
        </React.Fragment>
      ))}
    </div>
  );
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
      {progress(items, active)}
    </>
  );
  const parent = (
    <main className="onboarding-page parent-form">
      <Brand />
      {progress(['Parent info', 'Student details', 'Complete'], parentStep)}
      <h1>{parentStep === 0 ? 'Parent information' : 'Student details'}</h1>
      <p>
        {parentStep === 0
          ? 'Let’s start with your details.'
          : 'Tell us a little about your student.'}
      </p>
      <img
        className="hero-illustration"
        src={
          parentStep === 0 ? '/illustrations/parent-info.png' : '/illustrations/student-details.png'
        }
        alt=""
      />
      <form onSubmit={parentStep === 0 ? submitParent : submitStudent}>
        {parentStep === 0 ? (
          <>
            <label>
              Name <em>*</em>
              <input
                required
                value={stored('Parent Name')}
                onChange={(e) => persist('Parent Name', e.target.value)}
                placeholder="Enter your name"
              />
            </label>
            <label>
              Email <em>*</em>
              <input
                required
                type="email"
                value={stored('Parent Email')}
                onChange={(e) => persist('Parent Email', e.target.value)}
                placeholder="Enter your email"
              />
            </label>
            <label>
              Relationship <em>*</em>
              <select
                required
                value={stored('Relationship')}
                onChange={(e) => persist('Relationship', e.target.value)}
              >
                <option value="">Select relationship</option>
                <option>Mother</option>
                <option>Father</option>
                <option>Guardian</option>
                <option>Other</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Full Name <em>*</em>
              <input
                required
                value={stored('Student Name')}
                onChange={(e) => persist('Student Name', e.target.value)}
                placeholder="Enter student's full name"
              />
            </label>
            <label>
              Grade / Year <em>*</em>
              <select
                required
                value={stored('Grade')}
                onChange={(e) => persist('Grade', e.target.value)}
              >
                <option value="">Select grade / year</option>
                {[
                  'Grade 6',
                  'Grade 7',
                  'Grade 8',
                  'Grade 9',
                  'Grade 10',
                  'Grade 11',
                  'Grade 12',
                  'College',
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Student Mobile <span className="optional">Optional</span>
              <div className="phone-input">
                <span>🇮🇳 +91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  value={stored('Student Mobile')}
                  onChange={(e) => persist('Student Mobile', e.target.value)}
                  placeholder="00000 00000"
                />
              </div>
            </label>
            <label className="consent">
              <input type="checkbox" required />
              <span>
                I confirm that I am the parent or guardian and consent to creating this student
                account.
              </span>
            </label>
          </>
        )}
        <button className="primary wide" disabled={busy}>
          {busy ? 'Saving…' : parentStep === 0 ? 'Continue' : 'Submit'} <ArrowRight size={19} />
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}
    </main>
  );
  const screenContent = (
    <ClientScreens
      {...{
        busy,
        card,
        dashboard,
        error,
        heading,
        onboardingHeader,
        otp,
        parent,
        parentDashboard,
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
        saved,
        setOtp,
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
  if (view === 'Parent home')
    return (
      <div className="phone-shell parent-web-app">
        <div className="client-content">
          <header>
            <Brand />
            <div className="avatar">
              {(parentDashboard?.parent?.name || 'P')
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)}
            </div>
          </header>
          {screenContent}
        </div>
      </div>
    );
  const onboardingViews = [
    'Parent info',
    'Student details',
    'Download app',
    'Link expired',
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
