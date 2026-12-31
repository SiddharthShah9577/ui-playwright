import { devices } from '@playwright/test';
import { getCredentials, parseCredentials, parseEnvironmentConfig } from '../../src/config';
import { expect, test } from '../../src/fixtures';
import { createPlaywrightConfig } from '../../src/playwright-config';

const settings = {
  baseURL: 'https://example.com',
  headless: false,
  login: { path: '/login' },
  environments: { staging: { baseURL: 'https://staging.example.com' } },
};

test.describe('Environment settings', () => {
  test('the shared settings apply when no environment is selected', () => {
    expect(parseEnvironmentConfig(settings)).toEqual({
      baseURL: 'https://example.com',
      headless: false,
      workers: 2,
      login: { path: '/login' },
    });
  });

  test('TEST_ENV selects an environment and keeps the shared settings', () => {
    const config = parseEnvironmentConfig(settings, { TEST_ENV: 'staging' });
    expect(config.baseURL).toBe('https://staging.example.com');
    expect(config.login).toEqual({ path: '/login' });
  });

  test('an unknown TEST_ENV stops the run', () => {
    expect(() => parseEnvironmentConfig(settings, { TEST_ENV: 'prod' })).toThrow('only these environments: staging');
    expect(() => parseEnvironmentConfig({ baseURL: 'https://example.com' }, { TEST_ENV: 'prod' })).toThrow(
      'defines no "environments"',
    );
  });

  test('variables override the selected environment', () => {
    const config = parseEnvironmentConfig(settings, {
      TEST_ENV: 'staging',
      TEST_BASE_URL: 'http://localhost:3000',
      TEST_HEADLESS: 'true',
      TEST_WORKERS: '4',
    });
    expect(config).toMatchObject({ baseURL: 'http://localhost:3000', headless: true, workers: 4 });
  });

  test('empty variables are ignored and invalid ones are rejected', () => {
    const empty = { TEST_ENV: '', TEST_BASE_URL: '', TEST_HEADLESS: '', TEST_WORKERS: '' };
    expect(parseEnvironmentConfig(settings, empty)).toEqual(parseEnvironmentConfig(settings));
    expect(() => parseEnvironmentConfig(settings, { TEST_HEADLESS: 'yes' })).toThrow('TEST_HEADLESS');
    expect(() => parseEnvironmentConfig(settings, { TEST_WORKERS: '0' })).toThrow('TEST_WORKERS');
  });

  test('login is optional but must be complete', () => {
    expect(parseEnvironmentConfig({ baseURL: 'https://example.com' }).login).toBeUndefined();
    expect(() => parseEnvironmentConfig({ baseURL: 'https://example.com', login: {} })).toThrow('"login"');
  });
});

test.describe('Credentials', () => {
  test('each environment can have its own account', () => {
    const file = {
      username: 'shared-user',
      password: 'shared-pass',
      environments: { staging: { username: 'staging-user', password: 'staging-pass' } },
    };
    expect(parseCredentials(file, { TEST_ENV: 'staging' }).username).toBe('staging-user');
    expect(parseCredentials(file, { TEST_ENV: 'dev' }).username).toBe('shared-user');
    expect(() => parseCredentials({ environments: {} })).toThrow('non-empty "username"');
  });

  test('variables replace the credentials file, and need both values', () => {
    const { TEST_USERNAME, TEST_PASSWORD } = process.env;
    try {
      process.env.TEST_USERNAME = 'dummy-variable-user';
      process.env.TEST_PASSWORD = 'dummy-variable-pass';
      expect(getCredentials()).toEqual({ username: 'dummy-variable-user', password: 'dummy-variable-pass' });
      process.env.TEST_PASSWORD = '';
      expect(() => getCredentials()).toThrow('Set both TEST_USERNAME and TEST_PASSWORD');
    } finally {
      for (const [name, value] of Object.entries({ TEST_USERNAME, TEST_PASSWORD })) {
        if (value === undefined) {
          delete process.env[name];
        } else {
          process.env[name] = value;
        }
      }
    }
  });
});

test.describe('Shared Playwright config', () => {
  test('overrides merge into the shared settings', () => {
    const config = createPlaywrightConfig({ timeout: 5_000, use: { video: 'off' } });
    expect(config).toMatchObject({ testDir: './tests', timeout: 5_000, use: { video: 'off', trace: 'retain-on-failure' } });
    expect(config.projects?.map(({ name }) => name)).toEqual(['chromium']);
  });

  test('a project list replaces the shared one', () => {
    const config = createPlaywrightConfig({ projects: [{ name: 'firefox', use: devices['Desktop Firefox'] }] });
    expect(config.projects?.map(({ name }) => name)).toEqual(['firefox']);
  });
});
