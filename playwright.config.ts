import { defineConfig, devices } from '@playwright/test';
import { getEnvironmentConfig } from './src/config';
import { initializeLogFile } from './src/utils/logger';

const environment = getEnvironmentConfig();
initializeLogFile();

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: environment.workers,
  reporter: [['list'], ['allure-playwright', { resultsDir: 'allure-results' }]],
  outputDir: './test-results',
  use: {
    baseURL: environment.baseURL,
    headless: environment.headless,
    trace: 'retain-on-failure',
    video: 'on',
    ...devices['Desktop Chrome'],
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
