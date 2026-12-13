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

export default function ParentDashboardPage(props) {
  const {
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
  } = props;
  if (view === 'Parent home')
    return (
      <>
        {heading('Welcome, ' + (parentDashboard?.parent?.name || 'Parent'))}
        <p className="greeting">Here’s your family’s Alcovia setup at a glance.</p>
        {(parentDashboard?.students || []).map((student) =>
          card(
            <div className="profile-card">
              <div className="profile-avatar">
                {(student.name || 'S')
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div>
                <b>{student.name}</b>
                <span>{student.grade || 'Student account'}</span>
                <small>Setup status: {student.stage}</small>
              </div>
            </div>,
            'panel',
            student._id,
          ),
        )}
        {!parentDashboard && card(<p className="muted">Loading your family account…</p>)}
        {card(
          <>
            <h2>Next steps</h2>
            <p className="muted">
              Your student can install the Alcovia app and sign in with their mobile number.
            </p>
            <button className="outline" onClick={() => pick('Student sign in')}>
              Student app sign in <ArrowRight size={15} />
            </button>
          </>,
        )}
        <button
          className="outline wide"
          onClick={() => {
            sessionStorage.removeItem('alcovia:parent-auth-token');
            window.location.replace('/student-onboarding/');
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
      </>
    );
  return null;
}
