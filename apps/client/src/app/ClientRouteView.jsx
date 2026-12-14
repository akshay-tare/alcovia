/**
 * Client Route View — client application shell.
 *
 * This module resolves public, secure-link, and signed-in experiences while preserving their different access requirements.
 */

import React from 'react';
import ParentDashboardPage from '../features/parent/pages/ParentDashboardPage.jsx';
import StudentAppPages from '../features/student/pages/StudentAppPages.jsx';
import StudyLogPage from '../features/student/pages/StudyLogPage.jsx';
import OnboardingPages from '../features/onboarding/pages/OnboardingPages.jsx';

export default function ClientScreens(props) {
  // Route the current view into a role or flow-specific page while sharing state in the app shell.
  // Parent/student views are checked before onboarding because they use the same app shell.
  if (props.view === 'Parent info' || props.view === 'Student details') return props.parent;
  if (
    props.view === 'Parent home' ||
    props.view === 'Parent students' ||
    props.view === 'Parent schedule' ||
    props.view === 'Parent account'
  )
    return <ParentDashboardPage {...props} />;
  if (
    props.view === 'Today' ||
    props.view === 'Progress' ||
    props.view === 'Mentors' ||
    props.view === 'Account'
  )
    return <StudentAppPages {...props} />;
  if (
    props.view === 'Parent verify' ||
    props.view === 'Download app' ||
    props.view === 'Link expired' ||
    props.view === 'Link requested' ||
    props.view === 'App access' ||
    props.view === 'Student sign in' ||
    props.view === 'OTP verification' ||
    props.view === 'Question flow' ||
    props.view === 'Exam selection' ||
    props.view === 'Exam question' ||
    props.view === 'Interests' ||
    props.view === 'Complete'
  )
    return <OnboardingPages {...props} />;
  if (props.view === 'Study log') return <StudyLogPage {...props} />;
  return null;
}
