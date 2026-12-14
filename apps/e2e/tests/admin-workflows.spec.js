/**
 * Admin Workflows — browser tests
 *
 * Exercise operator flows through the visible interface so labels, controls, and API effects stay connected.
 */

import { test, expect } from '@playwright/test';

const staffSession = (role, name = role === 'cro' ? 'Neha Iyer' : 'Alcovia Admin') => ({
  token: `${role}-browser-token`,
  role,
  name,
});

test('CRO OTP login shows only the assigned student directory and CRO modules', async ({
  page,
}) => {
  await page.route('**/api/cro/auth/otp/request', (route) =>
    route.fulfill({ json: { success: true } }),
  );
  await page.route('**/api/cro/auth/otp/verify', (route) =>
    route.fulfill({ json: staffSession('cro') }),
  );
  await page.route('**/api/cro/dashboard', (route) =>
    route.fulfill({
      json: {
        total: 1,
        onboarding: 1,
        active: 0,
        attention: 0,
        stages: [{ _id: 'Parent onboarding', count: 1 }],
        students: [{ _id: 'assigned-1', name: 'Assigned Student', stage: 'Parent onboarding' }],
      },
    }),
  );
  await page.route('**/api/cro/engagement', (route) =>
    route.fulfill({
      json: {
        weeklyActivePct: 100,
        averageDailyHours: 1.2,
        longSessionPct: 0,
        atRisk: [],
        total: 1,
      },
    }),
  );
  await page.route('**/api/cro/attention', (route) => route.fulfill({ json: [] }));
  let requestedStudentsUrl;
  await page.route('**/api/cro/students', async (route) => {
    requestedStudentsUrl = route.request().url();
    await route.fulfill({
      json: [
        {
          _id: 'assigned-1',
          name: 'Assigned Student',
          parentName: 'Assigned Parent',
          parentEmail: 'assigned@example.test',
          stage: 'Parent onboarding',
          cro: 'Neha Iyer',
        },
      ],
    });
  });

  await page.goto('http://localhost:5174/');
  await page.getByRole('button', { name: 'CRO', exact: true }).click();
  await page.getByLabel('Work email').fill('neha@example.test');
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  await page.getByLabel('Six-digit code').fill('135790');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My Overview' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Questions' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'CROs' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'User guide' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Students', exact: true }).click();
  await expect(page.getByText('Assigned Student', { exact: true })).toBeVisible();
  await expect(page.getByText('Other CRO Student', { exact: true })).toHaveCount(0);
  expect(requestedStudentsUrl).toContain('/api/cro/students');
  await page.getByRole('button', { name: 'Engagement', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your portfolio engagement' })).toBeVisible();
  await page.getByRole('button', { name: /Needs attention/ }).click();
  await expect(page.getByText('No assigned families need attention right now.')).toBeVisible();
});

async function signInAdmin(page) {
  await page.route('**/api/admin/auth/login', (route) =>
    route.fulfill({ json: staffSession('admin') }),
  );
  await page.route('**/api/admin/notifications**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/demo', (route) =>
    route.fulfill({
      json: {
        students: [],
        settings: {
          services: {
            email: { enabled: true },
            sms: { enabled: true },
            whatsapp: { enabled: true },
          },
        },
      },
    }),
  );
  await page.route('**/api/admin/overview', (route) => route.fulfill({ json: {} }));
  await page.goto('http://localhost:5174/');
  await page.getByLabel('Username').fill('admin');
  await page.getByLabel('Password').fill('password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('admin can inspect a student, resend onboarding, and pause/resume automation', async ({
  page,
}) => {
  const student = {
    _id: 'student-browser-test',
    name: 'Browser Test Student',
    parentName: 'Browser Test Parent',
    parentEmail: 'parent@example.test',
    parentPhone: '+919876543210',
    stage: 'Parent onboarding',
    cro: 'Neha Iyer',
    automationPaused: false,
  };
  await signInAdmin(page);
  await page.route('**/api/admin/students', (route) => route.fulfill({ json: [student] }));
  await page.route('**/api/admin/notifications?studentId=student-browser-test', (route) =>
    route.fulfill({ json: [] }),
  );
  let resendCalls = 0;
  await page.route('**/api/admin/students/student-browser-test/resend', async (route) => {
    resendCalls += 1;
    await route.fulfill({ json: { queued: true }, status: 202 });
  });
  const pauseCalls = [];
  await page.route('**/api/admin/students/student-browser-test/automation', async (route) => {
    pauseCalls.push(route.request().postDataJSON());
    await route.fulfill({ json: { automationPaused: pauseCalls.at(-1).paused } });
  });

  await page.getByRole('button', { name: 'Students', exact: true }).click();
  await page.getByRole('row').filter({ hasText: 'Browser Test Student' }).click();
  await expect(page.getByRole('heading', { name: 'Browser Test Student' })).toBeVisible();
  await page.getByRole('button', { name: 'Resend parent link' }).click();
  await expect(
    page.getByText('A fresh onboarding link has been queued for the parent.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Pause automation' }).click();
  await expect(page.getByRole('button', { name: 'Resume automation' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume automation' }).click();
  await expect(page.getByRole('button', { name: 'Pause automation' })).toBeVisible();
  expect(resendCalls).toBe(1);
  expect(pauseCalls).toEqual([{ paused: true }, { paused: false }]);
});

test('admin can open the onboarding directory and review saved student answers', async ({
  page,
}) => {
  await signInAdmin(page);
  await page.route('**/api/admin/onboarding', (route) =>
    route.fulfill({
      json: [
        {
          _id: 'onboarding-student-1',
          name: 'Aarav Sharma',
          email: 'aarav@example.test',
          parentName: 'Meera Sharma',
          parentEmail: 'meera@example.test',
          stage: 'Active',
          cro: 'Neha Iyer',
          firstLoginAt: '2026-12-14T10:00:00.000Z',
          setupCompletedAt: '2026-12-14T10:10:00.000Z',
          responseCount: 2,
          flowVersion: 4,
        },
        ...Array.from({ length: 10 }, (_, index) => ({
          _id: `onboarding-student-${index + 2}`,
          name: `Student ${index + 2}`,
          parentName: `Parent ${index + 2}`,
          stage: 'Active',
          responseCount: index + 1,
        })),
      ],
    }),
  );
  await page.route('**/api/admin/onboarding/onboarding-student-1', (route) =>
    route.fulfill({
      json: {
        student: {
          _id: 'onboarding-student-1',
          name: 'Aarav Sharma',
          email: 'aarav@example.test',
          parentName: 'Meera Sharma',
          parentEmail: 'meera@example.test',
          parentPhone: '+919876543210',
          studentPhone: '+919876543211',
          stage: 'Active',
          cro: 'Neha Iyer',
          firstLoginAt: '2026-12-14T10:00:00.000Z',
          setupCompletedAt: '2026-12-14T10:10:00.000Z',
        },
        flow: { id: 'student-onboarding', name: 'Published Journey', version: 4 },
        responses: [
          {
            nodeId: 'q1',
            questionId: 'Q1',
            title: 'Preparing for an exam?',
            answerLabels: ['No'],
            answeredAt: '2026-12-14T10:02:00.000Z',
          },
          {
            nodeId: 'q3',
            questionId: 'Q3',
            title: 'Choose interests.',
            answerLabels: ['Coding', 'Business'],
            answeredAt: '2026-12-14T10:10:00.000Z',
          },
        ],
      },
    }),
  );

  await page.getByRole('button', { name: 'Onboarding', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Student onboarding' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: 'Aarav Sharma' });
  await expect(row).toContainText('2');
  await expect(page.getByText('Student 11')).toHaveCount(0);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Student 11')).toBeVisible();
  await page.getByRole('button', { name: 'Previous page' }).click();
  await row.click();
  await expect(page.getByRole('heading', { name: 'Question journey responses' })).toBeVisible();
  await expect(page.getByText('Published Journey · Version 4')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Preparing for an exam?' })).toBeVisible();
  await expect(page.getByText('Coding')).toBeVisible();
  await expect(page.getByText('Business')).toBeVisible();
});

test('admin can edit and preview a branching question flow in the visual builder', async ({
  page,
}) => {
  await signInAdmin(page);
  const flow = {
    id: 'browser-flow',
    name: 'Browser Flow',
    startNodeId: 'q1',
    nodes: [
      { id: 'start', type: 'start', title: 'Start', x: 330, y: 36 },
      {
        id: 'q1',
        questionId: 'Q1',
        type: 'question',
        key: 'examPreparation',
        title: 'Preparing for an exam?',
        description: 'Choose yes or no.',
        answerType: 'single',
        required: true,
        x: 215,
        y: 146,
        options: [
          { id: 'yes', label: 'Yes', value: 'Yes', nextNodeId: 'q2' },
          { id: 'no', label: 'No', value: 'No', nextNodeId: 'q3' },
        ],
      },
      {
        id: 'q2',
        questionId: 'Q2',
        type: 'question',
        key: 'exam',
        title: 'Which exam?',
        description: 'Select an exam.',
        answerType: 'single',
        required: true,
        x: 70,
        y: 360,
        options: [{ id: 'jee', label: 'JEE', value: 'JEE', nextNodeId: 'end' }],
      },
      {
        id: 'q3',
        questionId: 'Q3',
        type: 'question',
        key: 'interests',
        title: 'Choose Your Interests',
        description: 'Pick topics.',
        answerType: 'multi',
        required: true,
        x: 480,
        y: 360,
        options: [{ id: 'coding', label: 'Coding', value: 'Coding', nextNodeId: 'end' }],
      },
      { id: 'end', type: 'end', title: 'Complete', x: 355, y: 585 },
    ],
  };
  await page.route('**/api/admin/questions', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({ json: { draft: route.request().postDataJSON().flow } });
      return;
    }
    await route.fulfill({ json: { draft: flow, publishedAt: null } });
  });
  await page.getByRole('button', { name: 'Questions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Question Builder' })).toBeVisible();
  await expect(
    page.locator('.flow-canvas-node').filter({ hasText: 'Preparing for an exam?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Preview/ }).click();
  await expect(page.getByRole('heading', { name: 'Preparing for an exam?' })).toBeVisible();
  await page
    .locator('.flow-preview-modal')
    .getByRole('button', { name: 'Yes', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Which exam?' })).toBeVisible();

  await page.locator('.flow-preview-head button').click();
  await page.getByRole('button', { name: /Add Question/ }).click();
  const savedDraft = page.waitForRequest(
    (request) => request.url().includes('/api/admin/questions') && request.method() === 'PUT',
  );
  await page.getByLabel('Question text *').fill('What would you like to learn?');
  expect(
    (await savedDraft)
      .postDataJSON()
      .flow.nodes.some((node) => node.title === 'What would you like to learn?'),
  ).toBe(true);
});

test('admin user guide is searchable and jumps to the selected workflow', async ({ page }) => {
  await signInAdmin(page);
  const guideNav = page.getByRole('button', { name: 'User guide', exact: true });
  await guideNav.click();
  await expect(page.getByRole('heading', { name: 'Alcovia Admin user guide' })).toBeVisible();
  await expect(guideNav).toHaveClass(/active/);

  const search = page.getByRole('searchbox', { name: 'Search the user guide' });
  await search.fill('quiet hours');
  await expect(
    page.getByRole('heading', { name: 'Automation and service controls' }),
  ).toBeVisible();
  await expect(
    page.getByText(/Quiet hours affect follow-up reminders\. Initial onboarding notifications/),
  ).toBeVisible();

  await search.fill('no guide section has this phrase');
  await expect(page.getByText('No matching guide sections')).toBeVisible();
  await search.clear();
  await page
    .locator('.guide-navigation')
    .getByRole('button', { name: /Message templates/ })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Message templates', exact: true }),
  ).toBeInViewport();
});
