import { basename } from 'node:path';
import { test as base, expect } from '@playwright/test';
import { PageActions } from './pages/common/page-actions';
import { UiActions } from './pages/common/ui-actions';
import { LoginPage } from './pages/login-page';
import { captureTestArtifacts } from './utils/screenshots-artifacts';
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
  testLifecycle: [
    async ({ page }, use, testInfo) => {
      info(`TEST START: ${testInfo.title} | file=${basename(testInfo.file)} | retry=${testInfo.retry}`);
      if (testInfo.retry > 0) {
        warn(`Test retry ${testInfo.retry}: ${testInfo.title}`);
      }

      page.on('console', (message) => {
        const details = `Browser console ${message.type()}: ${message.text()}`;
        if (message.type() === 'warning') {
          warn(details);
        } else if (message.type() === 'error') {
          error(details);
        }
      });
      page.on('pageerror', (cause) => error(`Uncaught browser error: ${cause.message}`));

      await use();

      const outcome = testInfo.status ?? 'unknown';

      try {
        await captureTestArtifacts(page, testInfo);
      } finally {
        await clearSecretFields(page, testInfo);
        const finalStatus = testInfo.status ?? outcome;
        const summary = `TEST END: ${testInfo.title} | status=${finalStatus}`;
        if (finalStatus === 'failed' || finalStatus === 'timedOut' || finalStatus === 'interrupted') {
          error(summary);
        } else if (finalStatus === 'skipped') {
          warn(summary);
        } else {
          info(summary);
        }
      }
    },
    { auto: true },
  ],
});

export { expect };
