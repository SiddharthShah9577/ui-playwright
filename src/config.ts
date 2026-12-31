import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { registerSecret } from './utils/logger';

export interface EnvironmentConfig {
  baseURL: string;
  headless: boolean;
  workers: number;
  login: LoginConfig;
}

export interface LoginConfig {
  path: string;
}

const LOCATOR_TYPES = [
  'css',
  'xpath',
  'text',
  'label',
  'placeholder',
  'testId',
  'role',
  'altText',
  'title',
] as const;

export type LocatorType = (typeof LOCATOR_TYPES)[number];

export interface LocatorDefinition {
  locatorName: string;
  locatorType: LocatorType;
  locatorDetails: string;
  /** Only for the "role" type: the element's accessible name, such as a button's label. */
  accessibleName?: string;
}

export type PageLocatorConfig = Record<string, LocatorDefinition>;

export interface Credentials {
  username: string;
  password: string;
}

function readConfigJson(...pathSegments: string[]): unknown {
  const filePath = resolve(process.cwd(), 'config', ...pathSegments);
  return JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isLocatorType(value: unknown): value is LocatorType {
  return LOCATOR_TYPES.some((type) => type === value);
}

export function parsePageLocators(value: unknown, pageName: string): PageLocatorConfig {
  if (!isRecord(value)) {
    throw new Error(`config/locators/${pageName}.json must contain an object of locator definitions.`);
  }

  const pageLocators: PageLocatorConfig = {};
  for (const [key, locator] of Object.entries(value)) {
    if (
      !isRecord(locator) ||
      typeof locator.locatorName !== 'string' ||
      locator.locatorName.length === 0 ||
      !isLocatorType(locator.locatorType) ||
      typeof locator.locatorDetails !== 'string' ||
      locator.locatorDetails.length === 0
    ) {
      throw new Error(
        `Locator "${pageName}.${key}" must define non-empty locatorName, locatorType, and locatorDetails.`,
      );
    }

    const { accessibleName } = locator;
    if (accessibleName !== undefined && (typeof accessibleName !== 'string' || locator.locatorType !== 'role')) {
      throw new Error(`Locator "${pageName}.${key}" can only use a string accessibleName with the "role" type.`);
    }

    pageLocators[key] = {
      locatorName: locator.locatorName,
      locatorType: locator.locatorType,
      locatorDetails: locator.locatorDetails,
      accessibleName,
    };
  }

  return pageLocators;
}

export function getEnvironmentConfig(): EnvironmentConfig {
  const value = readConfigJson('environment.json');
  if (!isRecord(value) || typeof value.baseURL !== 'string') {
    throw new Error('config/environment.json must contain a string "baseURL".');
  }
  if (value.headless !== undefined && typeof value.headless !== 'boolean') {
    throw new Error('config/environment.json "headless" must be a boolean.');
  }
  if (
    value.workers !== undefined &&
    (typeof value.workers !== 'number' || !Number.isInteger(value.workers) || value.workers < 1)
  ) {
    throw new Error('config/environment.json "workers" must be a positive integer.');
  }

  let url: URL;
  try {
    url = new URL(value.baseURL);
  } catch {
    throw new Error('config/environment.json "baseURL" must be a valid absolute URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('config/environment.json "baseURL" must use HTTP or HTTPS.');
  }

  if (!isRecord(value.login) || typeof value.login.path !== 'string' || value.login.path.length === 0) {
    throw new Error('config/environment.json must define a non-empty "login.path".');
  }

  return {
    baseURL: url.toString().replace(/\/$/, ''),
    headless: value.headless ?? true,
    workers: value.workers ?? 2,
    login: {
      path: value.login.path,
    },
  };
}

export function getPageLocators(pageName: string): PageLocatorConfig {
  if (!/^[A-Za-z0-9_-]+$/.test(pageName)) {
    throw new Error(`Invalid page name for locator file: ${pageName}`);
  }
  return parsePageLocators(readConfigJson('locators', `${pageName}.json`), pageName);
}

export function getCredentials(): Credentials {
  let value: unknown;
  try {
    value = readConfigJson('credentials.json');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error(
        'Missing config/credentials.json. Copy config/credentials.example.json and provide your credentials.',
      );
    }
    throw error;
  }

  if (
    !isRecord(value) ||
    typeof value.username !== 'string' ||
    value.username.length === 0 ||
    typeof value.password !== 'string' ||
    value.password.length === 0
  ) {
    throw new Error('config/credentials.json must contain non-empty "username" and "password" strings.');
  }

  registerSecret(value.username);
  registerSecret(value.password);
  return { username: value.username, password: value.password };
}
