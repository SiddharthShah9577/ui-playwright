import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { test, type TestInfo } from '@playwright/test';

type LogLevel = 'INFO' | 'WARN' | 'ERROR';

const REDACTED = '[REDACTED]';
const secrets = new Set<string>();

/** Redacts this value from every later log entry and step error in the current worker. */
export function registerSecret(value: string): void {
  if (value.length > 0) {
    secrets.add(value);
  }
}

function redact(text: string): string {
  // Playwright call logs include typed values, for example: fill("my password")
  let redacted = text.replace(/fill\(".*"\)/g, `fill("${REDACTED}")`);
  for (const secret of secrets) {
    redacted = redacted.replaceAll(secret, REDACTED);
  }
  return redacted;
}

function createLogDirectoryPath(date: Date): string {
  const dateFolder = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const timeFolder = `${String(date.getHours()).padStart(2, '0')}-${String(date.getMinutes()).padStart(2, '0')}-${String(date.getSeconds()).padStart(2, '0')}`;
  return resolve(process.cwd(), 'Logs', dateFolder, timeFolder);
}

/** Starts the run's log folder. Worker processes inherit it through the environment. */
export function initializeLogFile(): void {
  getLogDirectory();
  info('Logging initialized');
}

function getLogDirectory(): string {
  process.env.PLAYWRIGHT_LOG_DIR ??= createLogDirectoryPath(new Date());
  return process.env.PLAYWRIGHT_LOG_DIR;
}

/** The current test's own log file, or run.logs outside a test. */
export function getLogFilePath(): string {
  const testInfo = currentTest();
  return join(getLogDirectory(), testInfo ? createTestLogName(testInfo) : 'run.logs');
}

const MAX_TEST_NAME_LENGTH = 100;

function createTestLogName(testInfo: TestInfo): string {
  const [file, ...titles] = testInfo.titlePath;
  const browser = getBrowserName(testInfo);
  const project = toFileName(testInfo.project.name);
  let name = `${toFileName(file.replace(/\.(spec|test)\.[^.]+$/, ''))}_${toFileName(titles.join(' '))}`;
  if (name.length > MAX_TEST_NAME_LENGTH) {
    // Keep shortened names unique.
    const hash = createHash('sha256').update(testInfo.testId).digest('hex').slice(0, 8);
    name = `${name.slice(0, MAX_TEST_NAME_LENGTH)}-${hash}`;
  }

  const parts = [`worker-${testInfo.workerIndex}`, browser];
  if (project && project !== browser) {
    parts.push(project);
  }
  parts.push(name);
  if (testInfo.repeatEachIndex > 0) {
    parts.push(`repeat-${testInfo.repeatEachIndex}`);
  }
  if (testInfo.retry > 0) {
    parts.push(`retry-${testInfo.retry}`);
  }
  return `${parts.join('_')}.logs`;
}

function toFileName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}

function getBrowserName(testInfo: TestInfo): string {
  const { browserName, defaultBrowserType } = testInfo.project.use;
  return browserName ?? defaultBrowserType ?? 'chromium';
}

function currentTest(): TestInfo | undefined {
  try {
    return test.info();
  } catch {
    return undefined; // Outside a test, for example while the config loads.
  }
}

function describeContext(): string {
  const testInfo = currentTest();
  if (!testInfo) {
    return '';
  }
  const testName = testInfo.titlePath.slice(1).join(' > ');
  return `[worker=${testInfo.workerIndex}] [browser=${getBrowserName(testInfo)}] [test=${testName}] `;
}

const MAX_WRITE_ATTEMPTS = 5;
const RETRY_DELAY_MS = 20;

/** Windows can briefly lock a log file, for example during a virus scan. Retry, and never fail a test over logging. */
function writeLog(level: LogLevel, message: string): void {
  const filePath = getLogFilePath();
  const entry = `${new Date().toISOString()} [${level}] ${redact(describeContext() + message)}\n`;
  for (let attempt = 1; ; attempt++) {
    try {
      mkdirSync(dirname(filePath), { recursive: true });
      appendFileSync(filePath, entry, 'utf8');
      return;
    } catch (cause) {
      if (attempt === MAX_WRITE_ATTEMPTS) {
        console.warn(`Could not write to the log file: ${cause instanceof Error ? cause.message : String(cause)}`);
        return;
      }
      // Logging is synchronous, so wait synchronously.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RETRY_DELAY_MS);
    }
  }
}

export function info(message: string): void {
  writeLog('INFO', message);
}

export function warn(message: string): void {
  writeLog('WARN', message);
}

export function error(message: string): void {
  writeLog('ERROR', message);
}

/** This framework's own code: `src` in this repository, `dist` once installed in another project. */
const FRAMEWORK_DIRECTORY = resolve(__dirname, '..') + sep;
const STACK_DEPTH = 50;

/** The stack lines that belong to the test or its page objects, not to this framework or an installed package. */
function getCallerFrames(stack: string): string[] {
  return stack
    .split('\n')
    .filter((line) => /^\s+at /.test(line) && !/node_modules|\(?node:/.test(line) && !line.includes(FRAMEWORK_DIRECTORY));
}

function captureCallerFrames(): string[] {
  const originalLimit = Error.stackTraceLimit;
  Error.stackTraceLimit = STACK_DEPTH;
  const { stack } = new Error();
  Error.stackTraceLimit = originalLimit;
  return getCallerFrames(stack ?? '');
}

/** Makes reports point to the line in the test, because Playwright errors raised in here only name framework code. */
function pointToCaller(cause: Error, callerFrames: string[]): void {
  const ownFrames = getCallerFrames(cause.stack ?? '');
  const frames = ownFrames.length > 0 ? ownFrames : callerFrames;
  if (frames.length > 0) {
    cause.stack = [`${cause.name}: ${cause.message}`, ...frames].join('\n');
  }
}

/** Runs the action as a named step in both the log file and the HTML report. */
export async function loggedStep<T>(description: string, action: () => T | Promise<T>): Promise<T> {
  const callerFrames = captureCallerFrames();
  const run = () => runLogged(description, action, callerFrames);
  return currentTest() ? test.step(redact(description), run) : run();
}

async function runLogged<T>(
  description: string,
  action: () => T | Promise<T>,
  callerFrames: string[],
): Promise<T> {
  info(`STEP START: ${description}`);
  try {
    const result = await action();
    info(`STEP PASS: ${description}`);
    return result;
  } catch (cause) {
    if (cause instanceof Error) {
      // The rethrown error is printed by reporters, so redact it as well as the log entry.
      const { message, stack } = cause;
      cause.message = redact(message);
      cause.stack = stack && redact(stack);
      pointToCaller(cause, callerFrames);
    }
    const details = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
    error(`STEP FAIL: ${description} | ${details}`);
    throw cause;
  }
}
