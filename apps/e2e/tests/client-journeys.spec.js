/**
 * Client Journeys — browser tests
 *
 * Cover public login and onboarding routes plus authenticated parent and student navigation in a real browser.
 */

import { test, expect } from '@playwright/test';

test('parent onboarding verifies, submits both forms, and offers app download and web access', async ({
  page,
}) => {
  let parentSubmission;
  let studentSubmission;
  await page.route('**/api/onboarding/browser-onboard-token/otp/request', (route) =>
    route.fulfill({ json: { success: true } }),
  );
  await page.route('**/api/onboarding/browser-onboard-token/otp/verify', (route) =>
    route.fulfill({ json: { verified: true } }),
  );
  await page.route('**/api/onboarding/browser-onboard-token/parent', async (route) => {
    parentSubmission = route.request().postDataJSON();
    await route.fulfill({ json: { success: true } });
  });
  await page.route('**/api/onboarding/browser-onboard-token/student', async (route) => {
    studentSubmission = route.request().postDataJSON();
    await route.fulfill({ json: { parentSessionToken: 'onboarded-parent-session' } });
  });
  await page.route('**/api/parent/dashboard', (route) =>
    route.fulfill({
      json: {
        parent: { name: 'Asha Rao', phone: '+919876543210' },
        students: [{ _id: 'student-1', name: 'Riya Rao', stage: 'App install' }],
        studyLogs: [],
        sessions: [],
      },
    }),
  );
  await page.route('**/api/onboarding/browser-onboard-token', (route) =>
    route.fulfill({
      json: {
        parent: { name: 'Asha Rao', email: 'asha@example.test', phone: '+919876543210' },
        student: { name: 'Riya Rao', grade: 'Grade 9' },
        stage: 'Parent onboarding',
        verified: false,
      },
    }),
  );

  await page.goto('/parent-onboarding/?token=browser-onboard-token');
  await expect(page.getByRole('heading', { name: 'Verify your mobile' })).toBeVisible();
  for (let index = 1; index <= 6; index += 1)
    await page.getByRole('textbox', { name: `Parent OTP digit ${index}` }).fill(String(index));
  await page.getByRole('button', { name: /Verify & continue/ }).click();
  await page.getByLabel(/Name/).fill('Asha Rao');
  await page.getByLabel(/Email/).fill('asha@example.test');
  await page.getByLabel('Relationship *').selectOption('Mother');
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByLabel('Full Name *').fill('Riya Rao');
  await page.getByLabel('Grade / Year *').selectOption('Grade 9');
  await page.getByLabel(/I confirm that I am the parent/).check();
  await page.getByRole('button', { name: /Submit/ }).click();
  await expect(page.getByRole('heading', { name: 'Form Submitted!' })).toBeVisible();
  expect(parentSubmission).toMatchObject({ name: 'Asha Rao', email: 'asha@example.test' });
  expect(studentSubmission).toMatchObject({ name: 'Riya Rao', grade: 'Grade 9', consent: true });
  await expect(page.getByRole('link', { name: /Download Android app/ })).toBeVisible();
  await page.getByRole('button', { name: /Continue on web/ }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Asha' })).toBeVisible();
});

test('parent app-access link selects parent and prefills mobile before OTP', async ({ page }) => {
  await page.route('**/api/auth/access/parent-browser-test', async (route) => {
    await route.fulfill({
      json: { role: 'parent', phone: '+919876543210', authenticated: false },
    });
  });

  await page.goto('/app-access/?token=parent-browser-test');
  await expect(page.getByRole('heading', { name: 'Your Alcovia app is ready' })).toBeVisible();
  await page.getByRole('button', { name: /Continue on web/ }).click();
  await expect(page).toHaveURL(/\/login\/$/);
  await expect(page.getByRole('radio', { name: 'Parent' })).toBeChecked();
  await expect(page.locator('input[type="tel"]')).toHaveValue('9876543210');

  let requested;
  await page.route('**/api/auth/otp/request', async (route) => {
    requested = route.request().postDataJSON();
    await route.fulfill({ json: { success: true }, status: 202 });
  });
  await page.route('**/api/auth/otp/verify', (route) =>
    route.fulfill({ json: { token: 'parent-session', role: 'parent' } }),
  );
  await page.route('**/api/parent/dashboard', (route) =>
    route.fulfill({
      json: {
        parent: { name: 'Asha Rao', phone: '+919876543210', email: 'asha@example.test' },
        students: [{ _id: 'student-1', name: 'Riya Rao', stage: 'App install' }],
        studyLogs: [],
        sessions: [],
      },
    }),
  );
  await page.getByRole('button', { name: /Send OTP/ }).click();
  expect(requested).toMatchObject({ role: 'parent', phone: '9876543210' });
  await expect(page.getByRole('heading', { name: 'Verify your number' })).toBeVisible();
  for (let index = 1; index <= 6; index += 1)
    await page.getByRole('textbox', { name: `OTP digit ${index}` }).fill(String(index));
  await page.getByRole('button', { name: /Verify & continue/ }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Asha' })).toBeVisible();
  await expect(page.getByText('Riya Rao', { exact: true })).toBeVisible();
});

test('student first login follows the branching question flow without changing its route', async ({
  page,
}) => {
  let answeredNo = false;
  const examQuestion = {
    id: 'exam-preparation',
    type: 'question',
    key: 'examPreparation',
    title: 'Preparing for a competitive exam?',
    description: 'Choose the answer that best describes you.',
    answerType: 'single',
    required: true,
    options: [
      { id: 'yes', label: 'Yes', value: 'Yes' },
      { id: 'no', label: 'No', value: 'No' },
    ],
  };
  await page.route('**/api/auth/otp/request', (route) =>
    route.fulfill({ json: { success: true } }),
  );
  await page.route('**/api/auth/otp/verify', (route) =>
    route.fulfill({
      json: { token: 'student-session', role: 'student', student: { name: 'Riya' } },
    }),
  );
  await page.route('**/api/student/question-flow', (route) =>
    route.fulfill({
      json: answeredNo
        ? {
            question: {
              id: 'interests',
              type: 'question',
              key: 'interests',
              title: 'Choose Your Interests',
              description: 'Pick topics to explore.',
              answerType: 'multi',
              required: true,
              options: [{ id: 'coding', label: 'Coding', value: 'Coding' }],
            },
            answers: { 'exam-preparation': 'No' },
          }
        : { question: examQuestion, answers: {} },
    }),
  );
  await page.route('**/api/student/question-flow/answer', async (route) => {
    const { answer } = route.request().postDataJSON();
    answeredNo = answer === 'No';
    await route.fulfill({
      json: {
        question: {
          id: 'interests',
          type: 'question',
          key: 'interests',
          title: 'Choose Your Interests',
          description: 'Pick topics to explore.',
          answerType: 'multi',
          required: true,
          options: [{ id: 'coding', label: 'Coding', value: 'Coding' }],
        },
        answers: { 'exam-preparation': 'No' },
      },
    });
  });

  await page.goto('/login/');
  await page.getByRole('radio', { name: 'Student' }).check();
  await page.locator('input[type="tel"]').fill('9876543210');
  await page.getByRole('button', { name: /Send OTP/ }).click();
  await expect(page.getByRole('heading', { name: 'Verify your number' })).toBeVisible();
  for (let index = 1; index <= 6; index += 1)
    await page.getByRole('textbox', { name: `OTP digit ${index}` }).fill(String(index));
  await page.getByRole('button', { name: /Verify & continue/ }).click();
  await expect(page.getByRole('heading', { name: examQuestion.title })).toBeVisible();
  const onboardingUrl = page.url();
  await page.getByRole('button', { name: 'No' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Choose Your Interests' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'JEE' })).toHaveCount(0);
  expect(page.url()).toBe(onboardingUrl);
});
