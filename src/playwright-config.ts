import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig, devices, type PlaywrightTestConfig, type ReporterDescription } from '@playwright/test';
import { getEnvironmentConfig } from './config';
import { initializeLogFile } from './utils/logger';

/** Adds the Allure reporter only when the project has it installed, because Playwright stops if a reporter is missing. */
function getReporters(): ReporterDescription[] {
  const reporters: ReporterDescription[] = [['list']];
  try {
    createRequire(resolve('package.json')).resolve('allure-playwright');
    reporters.push(['allure-playwright', { resultsDir: 'allure-results' }]);
  } catch {
    // Not installed: the list reporter is enough to run the tests.
  }
  return reporters;
}

/**
 * The shared Playwright configuration. Pass only what your project changes:
 * `use` is merged, while `projects` and `reporter` replace the shared ones.
 */
export function createPlaywrightConfig(overrides: PlaywrightTestConfig = {}): PlaywrightTestConfig {
  const environment = getEnvironmentConfig();
  initializeLogFile();

  const shared: PlaywrightTestConfig = {
    testDir: './tests',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 2 : 0,
    workers: environment.workers,
    reporter: getReporters(),
    outputDir: './test-results',
    use: {
      baseURL: environment.baseURL,
      headless: environment.headless,
      trace: 'retain-on-failure',
      video: 'on',
    },
  };
  if (!overrides.projects) {
    shared.projects = [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }];
  }
  return defineConfig(shared, overrides);
}
