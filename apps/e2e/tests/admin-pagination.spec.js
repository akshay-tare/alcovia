/**
 * Admin Pagination — browser coverage.
 *
 * Every Admin table is visited through the real interface and exercises page navigation and page-size changes against a growing data set.
 */

import { expect, test } from '@playwright/test';

const rows = Array.from({ length: 26 }, (_, index) => ({
  _id: `row-${index + 1}`,
  name: `Student ${String(index + 1).padStart(2, '0')}`,
  parentName: `Parent ${String(index + 1).padStart(2, '0')}`,
  parentEmail: `parent${index + 1}@example.test`,
  parentPhone: `+91987654${String(index + 1).padStart(4, '0')}`,
  email: `student${index + 1}@example.test`,
  phone: `+91987654${String(index + 1).padStart(4, '0')}`,
  stage: 'Active',
  cro: 'Test CRO',
  capacity: 40,
  assigned: index,
  escalations: 0,
  autoAssignment: true,
  createdAt: new Date('2026-01-01T00:00:00Z').toISOString(),
  updatedAt: new Date('2026-01-01T00:00:00Z').toISOString(),
}));

const staffSession = { token: 'admin-pagination-test', role: 'admin', name: 'Pagination Admin' };

async function installAdminFixtures(page) {
  await page.route('**/api/admin/auth/login', (route) => route.fulfill({ json: staffSession }));
  await page.route('**/api/admin/notifications**', (route) =>
    route.fulfill({ json: rows.map((row) => ({ ...row, recipient: { name: row.name } })) }),
  );
  await page.route('**/api/demo', (route) =>
    route.fulfill({
      json: {
        students: rows,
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
  await page.route('**/api/admin/overview', (route) =>
    route.fulfill({
      json: {
        students: rows.length,
        activeStudents: 20,
        onboardingStudents: 6,
        studentsLoggedIn: 20,
        setupCompletedStudents: 12,
        capturedPayments: 18,
        attention: 3,
        stages: [
          { _id: 'Active', count: 20 },
          { _id: 'Parent onboarding', count: 6 },
        ],
        activity: Array.from({ length: 8 }, (_, index) => ({
          label: `Week ${index + 1}`,
          logins: index + 1,
          studyLogs: 14 + index,
        })),
        notificationHealth: { deliveredLast7Days: 46, failedLast7Days: 4 },
        generatedAt: '2026-12-14T10:00:00.000Z',
      },
    }),
  );
  await page.route('**/api/admin/students', (route) => route.fulfill({ json: rows }));
  await page.route('**/api/admin/parents', (route) =>
    route.fulfill({
      json: rows.map((row) => ({
        _id: row._id,
        name: row.parentName,
        email: row.parentEmail,
        phone: row.parentPhone,
        cro: row.cro,
        students: [{ id: row._id, name: row.name, stage: row.stage }],
      })),
    }),
  );
  await page.route('**/api/admin/cros**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (/\/api\/admin\/cros\/row-\d+$/.test(path)) {
      await route.fulfill({
        json: {
          ...rows[0],
          _id: path.split('/').at(-1),
          status: 'Active',
          assigned: rows.length,
          students: rows,
          escalationRows: [],
          activity: [],
        },
      });
      return;
    }
    await route.fulfill({
      json: {
        cros: rows.map((row) => ({ ...row, status: 'Active' })),
        stats: { total: rows.length, active: rows.length, assigned: rows.length, escalations: 0 },
      },
    });
  });
  await page.route('**/api/admin/link-requests', (route) => route.fulfill({ json: rows }));
  await page.route('**/api/admin/attention', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/admin/engagement', (route) =>
    route.fulfill({
      json: {
        weeklyActivePct: 80,
        averageDailyHours: 1.2,
        loggedStudySessions: rows.length,
        atRisk: rows.map((row) => ({ ...row, missedDays: 2, lastStudyLogAt: row.createdAt })),
        recentLogs: rows.map((row) => ({
          ...row,
          studentId: row._id,
          subject: 'Math',
          activity: 'Practice',
          minutes: 30,
        })),
        sessions: [],
        total: rows.length,
        settings: { inactivityEscalationDays: 3 },
      },
    }),
  );
  await page.route('**/api/admin/simulator', (route) =>
    route.fulfill({
      json: {
        pendingParents: rows,
        pendingInstalls: rows,
        recentReminders: rows,
        recentInstallReminders: rows,
        maxReminders: 3,
        reminderIntervalHours: 4,
        queuedReminders: rows.length,
        queuedInstallReminders: rows.length,
      },
    }),
  );
}

async function signIn(page) {
  await page.goto('http://localhost:5174/');
  await page.getByLabel('Username').fill('admin');
  await page.getByLabel('Password').fill('password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Students', exact: true })).toBeVisible();
}

async function exercisePager(page, pagerIndex = 0) {
  const pager = page.locator('.table-pagination').nth(pagerIndex);
  await expect(pager).toContainText('Showing 1–10 of 26');
  await expect(pager.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await pager.getByRole('button', { name: 'Next page' }).click();
  await expect(pager).toContainText('Showing 11–20 of 26');
  await pager.getByLabel(/Rows per page/).selectOption('25');
  await expect(pager).toContainText('Showing 1–25 of 26');
  await pager.getByRole('button', { name: 'Next page' }).click();
  await expect(pager).toContainText('Showing 26–26 of 26');
  await pager.getByRole('button', { name: 'Previous page' }).click();
  await expect(pager).toContainText('Showing 1–25 of 26');
}

test('overview presents live metrics, activity and pipeline visualizations', async ({ page }) => {
  await installAdminFixtures(page);
  await signIn(page);
  const metrics = page.locator('.overview-metric');
  await expect(metrics).toHaveCount(6);
  await expect(metrics.nth(0)).toContainText('26');
  await expect(metrics.nth(3)).toContainText('12');
  await expect(metrics.nth(4)).toContainText('18');
  await expect(page.locator('.overview-chart svg')).toBeVisible();
  await expect(page.locator('.overview-donut')).toBeVisible();
  await expect(page.getByText('60%', { exact: true })).toBeVisible();
  await expect(page.getByText('92%', { exact: true })).toBeVisible();
  await page.getByLabel('Filter recent students by stage').selectOption('Active');
  await expect(page.locator('.table-pagination').first()).toContainText('of 26 students');
});

test('all Admin tables paginate and respond to page-size changes', async ({ page }) => {
  await installAdminFixtures(page);
  await signIn(page);

  await exercisePager(page); // Overview: recent students

  await page.getByRole('button', { name: 'Students', exact: true }).click();
  await exercisePager(page); // Student pipeline
  await page.getByPlaceholder('Search students or parent contacts…').fill('Student 26');
  await expect(page.locator('.table-wrap tbody tr')).toHaveCount(1);
  await expect(page.locator('.table-pagination')).toHaveCount(0);
  await page.getByPlaceholder('Search students or parent contacts…').clear();
  await expect(page.locator('.table-pagination').first()).toContainText('Showing 1–25 of 26');

  await page.getByRole('button', { name: 'Parents', exact: true }).click();
  await exercisePager(page); // Parent directory

  await page.getByRole('button', { name: 'CROs', exact: true }).click();
  await exercisePager(page); // CRO directory
  await page.locator('.cro-table tbody button.cro-person').first().click();
  await expect(page.locator('.cro-profile-page')).toBeVisible();
  await exercisePager(page); // Assigned students in the CRO profile

  await page.getByRole('button', { name: 'Needs attention', exact: false }).click();
  await page.getByRole('tab', { name: /Parent link requests/ }).click();
  await exercisePager(page); // Parent link requests

  await page.getByRole('button', { name: 'Engagement', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Engagement', exact: true })).toBeVisible();
  await expect(page.locator('.table-pagination')).toHaveCount(2);
  await exercisePager(page, 0); // Engagement watchlist
  await exercisePager(page, 1); // Recent study logs

  await page
    .locator('.sidebar')
    .getByRole('button', { name: 'Notifications', exact: true })
    .click();
  await exercisePager(page); // Notification outbox

  await page.getByRole('button', { name: 'Simulator', exact: true }).click();
  await expect(page.locator('.table-pagination')).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) await exercisePager(page, index);
});

test('empty and changing table results keep pagination valid', async ({ page }) => {
  await installAdminFixtures(page);
  await signIn(page);
  await page.getByRole('button', { name: 'CROs', exact: true }).click();
  await page.locator('.table-section-filters select').first().selectOption('Inactive');
  await expect(page.locator('.table-pagination')).toHaveCount(0);
  await expect(page.getByText('No CROs match these filters.')).toBeVisible();
  await page.locator('.table-section-filters select').first().selectOption('All statuses');
  await expect(page.locator('.table-pagination').first()).toContainText('Showing 1–10 of 26 CROs');
});

test('CRO assigned-family follow-up table paginates within the CRO view', async ({ page }) => {
  await page.route('**/api/cro/auth/otp/request', (route) =>
    route.fulfill({ json: { success: true } }),
  );
  await page.route('**/api/cro/auth/otp/verify', (route) =>
    route.fulfill({
      json: { token: 'cro-browser-token', role: 'cro', name: 'Neha Iyer' },
    }),
  );
  await page.route('**/api/cro/dashboard', (route) =>
    route.fulfill({
      json: {
        total: rows.length,
        onboarding: rows.length,
        active: 0,
        attention: 0,
        stages: [{ _id: 'Parent onboarding', count: rows.length }],
        students: rows,
      },
    }),
  );
  await page.route('**/api/cro/attention', (route) =>
    route.fulfill({ json: rows.map((row) => ({ ...row, attentionReason: 'Parent follow-up' })) }),
  );
  await page.goto('http://localhost:5174/');
  await page.getByRole('button', { name: 'CRO', exact: true }).click();
  await page.getByLabel('Work email').fill('neha@example.test');
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  await page.getByLabel('Six-digit code').fill('135790');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My Overview' })).toBeVisible();
  await page.getByRole('button', { name: /Needs attention/ }).click();
  await exercisePager(page); // CRO assigned-family follow-ups
});
