/**
 * Study Log Page — student application page.
 *
 * This view presents student progress and actions from the authenticated API session so multiple clients see the same durable state.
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

export default function StudyLogPage(props) {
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
  if (view === 'Study log')
    return (
      <>
        {heading('Add a study log')}
        <p className="greeting">Capture what you worked on today.</p>
        {card(
          <form onSubmit={saveStudyLog}>
            <label>
              Subject
              <select name="subject" required>
                <option value="">Choose a subject</option>
                <option>Business</option>
                <option>Coding</option>
                <option>Wellbeing</option>
              </select>
            </label>
            <label>
              What did you work on?
              <input name="activity" required placeholder="e.g. Designed my first logo" />
            </label>
            <label>
              Time spent
              <select name="minutes">
                <option value="30">30 minutes</option>
                <option value="60">1 hour</option>
                <option value="90">1 hour 30 minutes</option>
                <option value="120">2 hours</option>
              </select>
            </label>
            <button className="primary wide">{saved ? 'Log added ✓' : 'Save study log'}</button>
            {error && <p className="form-error">{error}</p>}
          </form>,
        )}
      </>
    );
  return null;
}
