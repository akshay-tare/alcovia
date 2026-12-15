/**
 * Onboarding Pages — client onboarding flow.
 *
 * Onboarding steps share one route and retain progress locally while secure tokens and persisted completion remain API-controlled.
 */

import React from 'react';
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
import Brand from '../../../shared/components/Brand.jsx';
import { istDayKey } from '../../../shared/services/api.js';

function pasteOtp(event, setOtp) {
  // Mobile browsers often paste a full code into one box; fan its digits out across all six inputs.
  const pastedDigits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
  if (!pastedDigits) return;

  event.preventDefault();
  setOtp(pastedDigits);
  const boxes = event.currentTarget.parentElement.querySelectorAll('input');
  boxes[Math.min(pastedDigits.length, 6) - 1]?.focus();
}

export default function OnboardingPages(props) {
  const {
    appAccessLoading,
    appAccessToken,
    busy,
    card,
    continueOnWeb,
    dashboard,
    error,
    heading,
    loginRole,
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
    setLoginRole,
    setParentOtp,
    setQuestionAnswer,
    setSaved,
    stored,
    studentSessions,
    submitQuestionAnswer,
    verifyParentOtp,
    verifyStudentOtp,
    view,
  } = props;
  if (view === 'Parent verify')
    return (
      <main className="onboarding-page student-flow parent-otp">
        {onboardingHeader(['Parent info', 'Student details', 'Complete'], 0)}
        <h1>Verify your mobile</h1>
        <p>
          We sent a one-time code to the mobile number used for this payment by SMS and WhatsApp.
        </p>
        <div className="verified-phone">
          <Smartphone size={18} />
          <span>IN +91&nbsp; {parentPhone.replace(/^\+91/, '')}</span>
        </div>
        <img className="hero-illustration otp-art" src="/illustrations/student-otp.png" alt="" />
        <form onSubmit={verifyParentOtp}>
          <label>Enter OTP</label>
          <div className="otp-boxes">
            {Array.from(
              {
                length: 6,
              },
              (_, i) => (
                <input
                  key={i}
                  aria-label={`Parent OTP digit ${i + 1}`}
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={parentOtp[i] || ''}
                  onPaste={(event) => pasteOtp(event, setParentOtp)}
                  onChange={(e) => {
                    const chars = parentOtp.split('');
                    chars[i] = e.target.value.replace(/\D/g, '');
                    setParentOtp(chars.join('').slice(0, 6));
                    if (e.target.value) e.target.nextElementSibling?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !e.currentTarget.value)
                      e.currentTarget.previousElementSibling?.focus();
                  }}
                />
              ),
            )}
          </div>
          <div className="resend">
            Code sent to SMS and WhatsApp ·{' '}
            <button type="button" onClick={resendParentOtp} disabled={busy}>
              Resend code
            </button>
          </div>
          <button className="primary wide" disabled={parentOtp.length !== 6 || busy}>
            {busy ? 'Verifying…' : 'Verify & continue'} <ArrowRight />
          </button>
        </form>
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  if (view === 'Download app')
    return (
      <main className="onboarding-page outcome-page">
        {onboardingHeader(['Parent info', 'Student details', 'Complete'], 2)}
        <h1>Form Submitted!</h1>
        <p>We’ve received your information. Your student is ready to get started with Alcovia.</p>
        <img
          className="hero-illustration success-art"
          src="/illustrations/parent-complete.png"
          alt=""
        />
        <a className="primary wide" href="/api/app/download" target="_blank" rel="noreferrer">
          Download Android app <ArrowRight />
        </a>
        <button className="outline wide parent-web-continue" onClick={continueOnWeb}>
          Continue on web <ArrowRight />
        </button>
        <section className="first-login">
          <b>First time logging in?</b>
          <p>Use the mobile number shared by your parent to sign in and get started.</p>
        </section>
      </main>
    );
  if (view === 'Link expired')
    return (
      <main className="onboarding-page outcome-page expired-page">
        <Brand />
        <img className="hero-illustration" src="/illustrations/link-expired.png" alt="" />
        <h1>Link Expired</h1>
        <p>This onboarding link has expired. Request a fresh link from our team.</p>
        <button className="primary wide" onClick={requestNewLink} disabled={busy}>
          {busy ? 'Requesting…' : 'Request new link'} <ArrowRight />
        </button>
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  if (view === 'Link requested')
    return (
      <main className="onboarding-page outcome-page">
        <Brand />
        <div className="state-icon complete">
          <CheckCircle2 />
        </div>
        <h1>Request received</h1>
        <p>
          The Alcovia team will review your request and send a new secure onboarding link to your
          payment contact details.
        </p>
      </main>
    );
  if (view === 'App access')
    return (
      <main className="onboarding-page outcome-page app-access-page">
        <header className="onboard-header"><Brand /></header>
        <div className="state-icon complete"><Smartphone /></div>
        <h1>Your Alcovia app is ready</h1>
        <p>
          This link is for your {loginRole} account. Download the app or continue securely on the
          web.
        </p>
        <a className="primary wide" href="/api/app/download" target="_blank" rel="noreferrer">
          Download Android app <ArrowRight />
        </a>
        <button
          className="outline wide parent-web-continue"
          onClick={() => pick('Student sign in')}
          disabled={appAccessLoading}
        >
          {appAccessLoading ? 'Checking your session…' : 'Continue on web'} <ArrowRight />
        </button>
        {!appAccessToken && <p className="form-error">This app access link is missing or invalid. You can still sign in manually.</p>}
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  if (view === 'Student sign in')
    return (
      <main className="onboarding-page student-flow">
        <header className="onboard-header"><Brand /></header>
        <h1>Sign in to Alcovia</h1>
        <p>Choose your account type and enter the mobile number linked to your account.</p>
        <fieldset className="login-role-select">
          <legend>I’m signing in as</legend>
          <label>
            <input type="radio" name="login-role" value="parent" checked={loginRole === 'parent'} onChange={() => setLoginRole('parent')} />
            <span>Parent</span>
          </label>
          <label>
            <input type="radio" name="login-role" value="student" checked={loginRole === 'student'} onChange={() => setLoginRole('student')} />
            <span>Student</span>
          </label>
        </fieldset>
        <img
          className="hero-illustration student-signin-art"
          src="/illustrations/student-signin.png"
          alt=""
        />
        <form onSubmit={requestStudentOtp}>
          <label>Mobile number</label>
          <div className="phone-input">
            <span>🇮🇳 +91</span>
            <input
              required
              type="tel"
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              placeholder="00000 00000"
              value={stored('Login Mobile')}
              onChange={(e) => persist('Login Mobile', e.target.value)}
            />
          </div>
          <button className="primary wide" disabled={busy}>
            {busy ? 'Sending…' : 'Send OTP'} <ArrowRight />
          </button>
        </form>
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  if (view === 'OTP verification')
    return (
      <main className="onboarding-page student-flow">
        <header className="onboard-header"><Brand /></header>
        <h1>Verify your number</h1>
        <p>Enter the 6-digit code sent to your {loginRole} mobile number, +91 {stored('Login Mobile')}</p>
        <img className="hero-illustration otp-art" src="/illustrations/student-otp.png" alt="" />
        <form onSubmit={verifyStudentOtp}>
          <label>Enter OTP</label>
          <div className="otp-boxes">
            {Array.from(
              {
                length: 6,
              },
              (_, i) => (
                <input
                  key={i}
                  aria-label={`OTP digit ${i + 1}`}
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={otp[i] || ''}
                  onPaste={(event) => pasteOtp(event, setOtp)}
                  onChange={(e) => {
                    const chars = otp.split('');
                    chars[i] = e.target.value.replace(/\D/g, '');
                    setOtp(chars.join('').slice(0, 6));
                    if (e.target.value) e.target.nextElementSibling?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !e.currentTarget.value)
                      e.currentTarget.previousElementSibling?.focus();
                  }}
                />
              ),
            )}
          </div>
          <div className="resend">
            Resend code in{' '}
            <button type="button" onClick={requestStudentOtp}>
              Resend code
            </button>
          </div>
          <button className="primary wide" disabled={otp.length !== 6 || busy}>
            {busy ? 'Verifying…' : 'Verify & continue'} <ArrowRight />
          </button>
        </form>
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  if (view === 'Question flow') {
    if (!questionNode)
      return (
        <main className="onboarding-page student-flow">
          <Brand />
          <p>Loading your next question…</p>
        </main>
      );
    const selectedValues = Array.isArray(questionAnswer) ? questionAnswer : [questionAnswer],
      multi = questionNode.answerType === 'multi';
    const choose = (value) =>
      setQuestionAnswer((current) =>
        multi
          ? current.includes(value)
            ? current.filter((item) => item !== value)
            : [...current, value]
          : value,
      );
    const options = questionNode.options || [],
      step = questionNode.key === 'interests' ? 2 : 1;
    const optionSelected = (value) => selectedValues.includes(value);
    return (
      <main className="onboarding-page student-flow">
        {onboardingHeader(
          ['Sign in', 'Your goals', 'Interests', 'Complete'],
          step,
          questionNode.key === 'interests',
        )}
        <h1>{questionNode.title}</h1>
        <p>{questionNode.description || 'Choose the answer that best describes you.'}</p>
        {questionNode.type === 'message' ? (
          <div className="question-flow-message">
            {questionNode.description || questionNode.title}
          </div>
        ) : questionNode.key === 'examPreparation' ? (
          <div className="answer-cards">
            {options.map((option, index) => (
              <button
                key={option.id}
                className={'answer-card ' + (optionSelected(option.value) ? 'selected' : '')}
                onClick={() => choose(option.value)}
              >
                <span className={'sprite exam ' + (index === 0 ? 'exam-yes' : 'exam-no')} />
                <b>{option.label}</b>
                <i>{optionSelected(option.value) ? '✓' : ''}</i>
              </button>
            ))}
          </div>
        ) : questionNode.key === 'exam' ? (
          <div className="exam-options">
            {options.map((option, index) => (
              <button
                key={option.id}
                className={'exam-option ' + (optionSelected(option.value) ? 'selected' : '')}
                onClick={() => choose(option.value)}
              >
                <span
                  className={'sprite exam ' + ['exam-jee', 'exam-neet', 'exam-other'][index % 3]}
                />
                <b>{option.label}</b>
                <i>{optionSelected(option.value) ? '✓' : ''}</i>
              </button>
            ))}
          </div>
        ) : questionNode.key === 'interests' ? (
          <div className="interest-grid">
            {options.map((option) => (
              <button
                key={option.id}
                className={'interest-card ' + (optionSelected(option.value) ? 'selected' : '')}
                onClick={() => choose(option.value)}
              >
                <span
                  className={
                    'sprite interest interest-' +
                    String(option.value)
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                  }
                />
                <b>{option.label}</b>
                <i>{optionSelected(option.value) ? '✓' : ''}</i>
              </button>
            ))}
          </div>
        ) : (
          <div className={'question-answer-options ' + (multi ? 'multiple' : '')}>
            {options.map((option) => (
              <button
                key={option.id}
                className={optionSelected(option.value) ? 'selected' : ''}
                onClick={() => choose(option.value)}
              >
                {option.label}
                {optionSelected(option.value) && <CheckCircle2 size={17} />}
              </button>
            ))}
          </div>
        )}
        <button
          className="primary wide"
          disabled={
            busy ||
            (!selectedValues.length &&
              questionNode.type !== 'message' &&
              questionNode.required !== false)
          }
          onClick={submitQuestionAnswer}
        >
          {busy ? 'Saving…' : 'Continue'} <ArrowRight />
        </button>
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  }
  if (view === 'Exam selection')
    return (
      <main className="onboarding-page student-flow">
        {onboardingHeader(['Sign in', 'Your goals', 'Interests', 'Complete'], 1)}
        <h1>Preparing for a competitive exam?</h1>
        <p>This helps us personalize your learning journey.</p>
        <div className="answer-cards">
          {[
            ['Yes', 'exam-yes'],
            ['No', 'exam-no'],
          ].map(([label, img]) => (
            <button
              key={label}
              className={'answer-card ' + (stored('Exam prep') === label ? 'selected' : '')}
              onClick={() => persist('Exam prep', label)}
            >
              <span className={'sprite exam ' + img} />
              <b>{label}</b>
              <i>{stored('Exam prep') === label ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button
          className="primary wide"
          onClick={() => pick(stored('Exam prep') === 'No' ? 'Interests' : 'Exam question')}
        >
          Continue <ArrowRight />
        </button>
      </main>
    );
  if (view === 'Exam question')
    return (
      <main className="onboarding-page student-flow">
        {onboardingHeader(['Sign in', 'Your goals', 'Interests', 'Complete'], 1)}
        <h1>Which exam?</h1>
        <p>Select the exam you’re preparing for.</p>
        <div className="exam-options">
          {[
            ['JEE', 'exam-jee'],
            ['NEET', 'exam-neet'],
            ['Other', 'exam-other'],
          ].map(([label, img]) => (
            <button
              key={label}
              className={'exam-option ' + (stored('Exam') === label ? 'selected' : '')}
              onClick={() => persist('Exam', label)}
            >
              <span className={'sprite exam ' + img} />
              <b>{label}</b>
              <i>{stored('Exam') === label ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button className="primary wide" onClick={() => pick('Interests')}>
          Continue <ArrowRight />
        </button>
      </main>
    );
  if (view === 'Interests')
    return (
      <main className="onboarding-page student-flow">
        {onboardingHeader(['Sign in', 'Your goals', 'Interests', 'Complete'], 2, true)}
        <h1>Choose Your Interests</h1>
        <p>Pick the topics you’re excited to explore.</p>
        <div className="interest-grid">
          {[
            ['Business', 'interest-business'],
            ['Coding', 'interest-coding'],
            ['Music', 'interest-music'],
            ['Art', 'interest-art'],
          ].map(([label, img]) => (
            <button
              key={label}
              className={
                'interest-card ' + (stored('Interest:' + label) === 'true' ? 'selected' : '')
              }
              onClick={() =>
                persist(
                  'Interest:' + label,
                  stored('Interest:' + label) === 'true' ? 'false' : 'true',
                )
              }
            >
              <span className={'sprite interest ' + img} />
              <b>{label}</b>
              <i>{stored('Interest:' + label) === 'true' ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button className="primary wide" onClick={saveStudentSetup} disabled={busy}>
          {busy ? 'Saving…' : 'Continue'} <ArrowRight />
        </button>
        {error && <p className="form-error">{error}</p>}
      </main>
    );
  if (view === 'Complete')
    return (
      <main className="onboarding-page student-flow complete-flow">
        {onboardingHeader(['Sign in', 'Your goals', 'Interests', 'Complete'], 3, true)}
        <img
          className="hero-illustration student-complete-art"
          src="/illustrations/student-complete.png"
          alt=""
        />
        <h1>You’re All Set!</h1>
        <p>Your Alcovia journey is ready to begin.</p>
        <div className="complete-list">
          <div>
            <CheckCircle2 /> Your profile is ready
          </div>
          <div>
            <CheckCircle2 /> Your interests are saved
          </div>
          <div>
            <CheckCircle2 /> Your learning plan is waiting
          </div>
        </div>
        <button className="primary wide" onClick={() => pick('Today')}>
          Go to Today <ArrowRight />
        </button>
      </main>
    );
  return null;
}
