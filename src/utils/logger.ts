import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

let logFilePath: string | undefined;
type LogLevel = 'INFO' | 'WARN' | 'ERROR';

function createLogFilePath(date: Date): string {
  const dateFolder = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const timeFile = `${String(date.getHours()).padStart(2, '0')}-${String(date.getMinutes()).padStart(2, '0')}-${String(date.getSeconds()).padStart(2, '0')}.logs`;
  return resolve(process.cwd(), 'Logs', dateFolder, timeFile);
}

export function initializeLogFile(): void {
  logFilePath = process.env.PLAYWRIGHT_LOG_FILE ?? createLogFilePath(new Date());
  process.env.PLAYWRIGHT_LOG_FILE = logFilePath;
  mkdirSync(dirname(logFilePath), { recursive: true });
  info('Logging initialized');
}

export function getLogFilePath(): string {
  if (!logFilePath) {
    initializeLogFile();
  }
  if (!logFilePath) {
    throw new Error('Unable to initialize the Playwright log file path.');
  }
  return logFilePath;
}

function writeLog(level: LogLevel, message: string): void {
  const filePath = getLogFilePath();
  mkdirSync(dirname(filePath), { recursive: true });
  appendFileSync(filePath, `${new Date().toISOString()} [${level}] ${message}\n`, 'utf8');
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

export async function loggedStep<T>(description: string, action: () => T | Promise<T>): Promise<T> {
  info(`STEP START: ${description}`);
  try {
    const result = await action();
    info(`STEP PASS: ${description}`);
    return result;
  } catch (cause) {
    const details = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
    error(`STEP FAIL: ${description} | ${details}`);
    throw cause;
  }
}
