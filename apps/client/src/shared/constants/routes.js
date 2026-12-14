/**
 * Routes — client route definitions.
 *
 * Centralizing paths prevents navigation links and access checks from drifting apart.
 */

export const CLIENT_ROUTES = {
  // Only login is a generally public entry; onboarding routes require a server-issued token.
  auth: {
    login: '/login/',
    appAccess: '/app-access/',
  },
  onboarding: {
    parent: '/parent-onboarding/',
    student: '/student-onboarding/',
  },
  parent: {
    home: '/parent/',
    students: '/parent/students/',
    schedule: '/parent/schedule/',
    account: '/parent/account/',
  },
  student: {
    today: '/',
    progress: '/progress/',
    mentors: '/mentors/',
    account: '/account/',
    studyLog: '/study-log/',
  },
};

export const routeByView = {
  // Several UI steps map to one URL so advancing a wizard never drops its secure token.
  Today: CLIENT_ROUTES.student.today,
  Progress: CLIENT_ROUTES.student.progress,
  Mentors: CLIENT_ROUTES.student.mentors,
  Account: CLIENT_ROUTES.student.account,
  'Parent info': CLIENT_ROUTES.onboarding.parent,
  'Student details': CLIENT_ROUTES.onboarding.parent,
  'Download app': CLIENT_ROUTES.onboarding.parent,
  'Link expired': CLIENT_ROUTES.onboarding.parent,
  'Link requested': CLIENT_ROUTES.onboarding.parent,
  'Student sign in': CLIENT_ROUTES.auth.login,
  'OTP verification': CLIENT_ROUTES.auth.login,
  'App access': CLIENT_ROUTES.auth.appAccess,
  'Exam selection': CLIENT_ROUTES.onboarding.student,
  'Exam question': CLIENT_ROUTES.onboarding.student,
  Interests: CLIENT_ROUTES.onboarding.student,
  'Question flow': CLIENT_ROUTES.onboarding.student,
  Complete: CLIENT_ROUTES.onboarding.student,
  'Study log': CLIENT_ROUTES.student.studyLog,
  'Parent home': CLIENT_ROUTES.parent.home,
  'Parent students': CLIENT_ROUTES.parent.students,
  'Parent schedule': CLIENT_ROUTES.parent.schedule,
  'Parent account': CLIENT_ROUTES.parent.account,
};

export const viewByRoute = {
  [CLIENT_ROUTES.student.today]: 'Today',
  [CLIENT_ROUTES.student.progress]: 'Progress',
  [CLIENT_ROUTES.student.mentors]: 'Mentors',
  [CLIENT_ROUTES.student.account]: 'Account',
  [CLIENT_ROUTES.student.studyLog]: 'Study log',
  [CLIENT_ROUTES.onboarding.parent]: 'Parent info',
  [CLIENT_ROUTES.auth.login]: 'Student sign in',
  [CLIENT_ROUTES.auth.appAccess]: 'App access',
  [CLIENT_ROUTES.onboarding.student]: 'Question flow',
  [CLIENT_ROUTES.parent.home]: 'Parent home',
  [CLIENT_ROUTES.parent.students]: 'Parent students',
  [CLIENT_ROUTES.parent.schedule]: 'Parent schedule',
  [CLIENT_ROUTES.parent.account]: 'Parent account',
};
