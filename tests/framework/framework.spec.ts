import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, test } from '../../src/fixtures';
import { fillSecret } from '../../src/utils/fill-secret';
import * as logger from '../../src/utils/logger';
import { captureTestArtifacts } from '../../src/utils/screenshots-artifacts';

const readLog = (): string => readFileSync(logger.getLogFilePath(), 'utf8');

// Self-tests for the shared framework code. They use inline pages, so no network or credentials are needed.
test.describe('Framework self-tests', () => {
  test.use({ actionTimeout: 2_000 });

  test('handleDialog accepts a dialog opened by a click', async ({ page, ui }) => {
    await page.setContent('<button onclick="this.textContent = String(confirm(\'Sure?\'))">Open</button>');
    await ui.handleDialog(() => page.locator('button').click());
    await expect(page.locator('button')).toHaveText('true');
  });

  test('handleDialog dismisses a dialog opened after the click returns', async ({ page, ui }) => {
    await page.setContent(
      '<button onclick="setTimeout(() => { this.textContent = String(confirm(\'Sure?\')); }, 200)">Open</button>',
    );
    await ui.handleDialog(() => page.locator('button').click(), 'dismiss');
    await expect(page.locator('button')).toHaveText('false');
  });

  test('a failed fill does not expose the typed value', async ({ page }) => {
    const value = 'dummy-"quoted"-fill-value';
    await page.setContent('<input type="password" disabled>');
    const failure = await logger
      .loggedStep('Fill disabled input', () => page.locator('input').fill(value))
      .then(() => undefined, (cause: Error) => cause);

    expect(failure?.message).toContain('fill(');
    expect(`${failure?.message}${failure?.stack}`).not.toContain('-fill-value');
    expect(readLog()).not.toContain('-fill-value');
  });

  test('fillSecret sets the value and notifies the page', async ({ page }) => {
    await page.setContent(`<input type="password"><output></output><script>
      const input = document.querySelector('input');
      for (const type of ['input', 'change']) {
        input.addEventListener(type, () => { document.querySelector('output').textContent += type + ' '; });
      }
    </script>`);
    await fillSecret(page.locator('input'), 'dummy-filled-secret');

    await expect(page.locator('output')).toHaveText('input change');
    expect(await page.locator('input').evaluate((element: HTMLInputElement) => element.value)).toBe(
      'dummy-filled-secret',
    );
  });

  test('registered secrets are redacted from every log entry', () => {
    const secret = 'dummy-registered-value';
    logger.registerSecret(secret);
    logger.info(`Registered secret check: ${secret}`);

    expect(readLog()).toContain('Registered secret check: [REDACTED]');
    expect(readLog()).not.toContain(secret);
  });

  test('log lines name the worker, browser and test', async ({ browserName }, testInfo) => {
    const context = `[worker=${testInfo.workerIndex}] [browser=${browserName}] [test=Framework self-tests > ${testInfo.title}]`;
    await logger.loggedStep('Context check', () => undefined);

    expect(readLog()).toContain(`[INFO] ${context} STEP START: Context check`);
    expect(readLog()).toContain(`[INFO] ${context} STEP PASS: Context check`);
  });

  test('each test writes its own log file: worker, browser & name', ({ browserName }, testInfo) => {
    logger.info('Own log file check');

    expect(basename(logger.getLogFilePath())).toMatch(
      new RegExp(
        `^worker-${testInfo.workerIndex}_${browserName}_framework-framework_` +
          'framework-self-tests-each-test-writes-its-own-log-file-worker-browser-name(_|\\.logs$)',
      ),
    );
    const testStarts = readLog().split('\n').filter((line) => line.includes('TEST START:'));
    expect(testStarts).toHaveLength(1);
    expect(testStarts[0]).toContain(testInfo.title);
  });

  test(`long test names are shortened ${'x'.repeat(300)}`, () => {
    expect(basename(logger.getLogFilePath()).length).toBeLessThanOrEqual(180);
    logger.info('Long name check');
    expect(readLog()).toContain('Long name check');
  });

  test('an unwritable log file does not fail the test', ({}, testInfo) => {
    const originalDirectory = process.env.PLAYWRIGHT_LOG_DIR;
    const notADirectory = testInfo.outputPath('not-a-directory');
    writeFileSync(notADirectory, '');
    try {
      process.env.PLAYWRIGHT_LOG_DIR = notADirectory;
      expect(() => logger.info('Cannot be written')).not.toThrow();
    } finally {
      process.env.PLAYWRIGHT_LOG_DIR = originalDirectory;
    }
  });

  test('a test that closes its page still passes', async ({ page }) => {
    await page.close();
  });

  test('an artifact capture failure is logged as a warning', async ({ page }, testInfo) => {
    // A directory at the screenshot path makes the real screenshot write fail.
    mkdirSync(testInfo.outputPath(`${testInfo.status}.png`), { recursive: true });
    await captureTestArtifacts(page, testInfo);
    expect(readLog()).toMatch(/\[WARN\] .*Could not capture passed screenshot/);
  });
});

test.describe('Failure snapshots', () => {
  test.describe.configure({ mode: 'serial' });
  const snapshotPaths: string[] = [];
  // Joined at runtime because the snapshot file also quotes this source code.
  const secret = ['dummy', 'snapshot', 'secret'].join('-');

  for (const failure of ['assertion', 'thrown error']) {
    test(`${failure} after fillSecret`, async ({ page }, testInfo) => {
      test.fail(true, 'Fails on purpose so Playwright writes a failure snapshot.');
      snapshotPaths.push(testInfo.outputPath('error-context.md'));
      await page.setContent('<label>Password <input type="password"></label>');
      await fillSecret(page.locator('input'), secret);
      if (failure === 'assertion') {
        await expect(page.locator('input')).toBeHidden({ timeout: 200 });
      }
      throw new Error('Deliberate failure');
    });
  }

  test('failure snapshots do not contain secret values', () => {
    expect(snapshotPaths).toHaveLength(2);
    for (const path of snapshotPaths) {
      const snapshot = readFileSync(path, 'utf8');
      expect(snapshot).toContain('textbox "Password"');
      expect(snapshot).not.toContain(secret);
    }
  });
});

// Repeated in more than one spec file on purpose: shared hooks once ran only for the first file in each worker.
test('test lifecycle logging runs in this file', ({}, testInfo) => {
  expect(readFileSync(logger.getLogFilePath(), 'utf8')).toContain(`TEST START: ${testInfo.title} | file=${basename(testInfo.file)}`);
});
