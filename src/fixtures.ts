import { basename } from 'node:path';
import { test as base, expect } from '@playwright/test';
import { PageActions } from './pages/common/page-actions';
import { UiActions } from './pages/common/ui-actions';
import { LoginPage } from './pages/login-page';
import { attachTestLog, captureTestArtifacts } from './utils/screenshots-artifacts';
import { ApiActions } from './utils/api-actions';
import { clearSecretFields } from './utils/fill-secret';
import { error, info, warn } from './utils/logger';

interface FrameworkFixtures {
  app: PageActions;
  loginPage: LoginPage;
  ui: UiActions;
  api: ApiActions;
  testLifecycle: void;
}

export const test = base.extend<FrameworkFixtures>({
  // Browser logging and artifacts belong to the page, so a test that uses no page starts no browser.
  page: async ({ page }, use, testInfo) => {
    page.on('console', (message) => {
      const details = `Browser console ${message.type()}: ${message.text()}`;
      if (message.type() === 'warning') {
        warn(details);
      } else if (message.type() === 'error') {
        error(details);
      }
    });
    page.on('pageerror', (cause) => error(`Uncaught browser error: ${cause.message}`));

    await use(page);

    try {
      await captureTestArtifacts(page, testInfo, { attachLog: false });
    } finally {
      await clearSecretFields(page, testInfo);
    }
  },
  app: async ({ page }, use) => {
    await use(new PageActions(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  ui: async ({ page }, use) => {
    await use(new UiActions(page));
  },
  api: async ({ request }, use) => {
    await use(new ApiActions(request));
  },
  // An automatic fixture, because beforeEach/afterEach here would run only for the first spec file in each worker.
  // It starts before `page` and ends after it, so the attached log also covers the page's artifacts.
  testLifecycle: [
    async ({}, use, testInfo) => {
      info(`TEST START: ${testInfo.title} | file=${basename(testInfo.file)} | retry=${testInfo.retry}`);
      if (testInfo.retry > 0) {
        warn(`Test retry ${testInfo.retry}: ${testInfo.title}`);
      }

      await use();

      const status = testInfo.status ?? 'unknown';
      const summary = `TEST END: ${testInfo.title} | status=${status}`;
      if (status === 'failed' || status === 'timedOut' || status === 'interrupted') {
        error(summary);
      } else if (status === 'skipped') {
        warn(summary);
      } else {
        info(summary);
      }
      await attachTestLog(testInfo);
    },
    { auto: true },
  ],
});

export { expect };
