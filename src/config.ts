import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { registerSecret } from './utils/logger';

export interface EnvironmentConfig {
  baseURL: string;
  headless: boolean;
  workers: number;
  /** Only needed by projects that use the `loginPage` fixture. */
  login?: LoginConfig;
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

type Variables = Record<string, string | undefined>;

/** Reads a variable. CI systems pass an unset secret or input as an empty string, so treat that as missing. */
function readVariable(variables: Variables, name: string): string | undefined {
  return variables[name] || undefined;
}

/** Applies the entry that TEST_ENV names under "environments" on top of the shared settings. */
function selectEnvironment(
  value: Record<string, unknown>,
  variables: Variables,
  file: string,
): { settings: Record<string, unknown>; found: boolean } {
  const { environments, ...shared } = value;
  if (environments !== undefined && !isRecord(environments)) {
    throw new Error(`${file} "environments" must be an object of named environments.`);
  }
  const name = readVariable(variables, 'TEST_ENV');
  if (!name || !environments || !Object.hasOwn(environments, name)) {
    return { settings: shared, found: false };
  }
  const selected = environments[name];
  if (!isRecord(selected)) {
    throw new Error(`${file} environment "${name}" must be an object.`);
  }
  return { settings: { ...shared, ...selected }, found: true };
}

function applyVariables(settings: Record<string, unknown>, variables: Variables): Record<string, unknown> {
  const result = { ...settings };
  const baseURL = readVariable(variables, 'TEST_BASE_URL');
  if (baseURL) {
    result.baseURL = baseURL;
  }
  const headless = readVariable(variables, 'TEST_HEADLESS');
  if (headless) {
    if (headless !== 'true' && headless !== 'false') {
      throw new Error('TEST_HEADLESS must be "true" or "false".');
    }
    result.headless = headless === 'true';
  }
  const workers = readVariable(variables, 'TEST_WORKERS');
  if (workers) {
    if (!/^[1-9]\d*$/.test(workers)) {
      throw new Error('TEST_WORKERS must be a positive integer.');
    }
    result.workers = Number(workers);
  }
  return result;
}

export function parseEnvironmentConfig(value: unknown, variables: Variables = {}): EnvironmentConfig {
  if (!isRecord(value)) {
    throw new Error('config/environment.json must contain an object.');
  }
  const { settings: selected, found } = selectEnvironment(value, variables, 'config/environment.json');
  const environmentName = readVariable(variables, 'TEST_ENV');
  if (environmentName && !found) {
    const names = isRecord(value.environments) ? Object.keys(value.environments).join(', ') : '';
    throw new Error(
      `TEST_ENV is "${environmentName}", but config/environment.json defines ${names ? `only these environments: ${names}` : 'no "environments"'}.`,
    );
  }

  const settings = applyVariables(selected, variables);
  if (typeof settings.baseURL !== 'string') {
    throw new Error('Set a string "baseURL" in config/environment.json, or set TEST_BASE_URL.');
  }
  if (settings.headless !== undefined && typeof settings.headless !== 'boolean') {
    throw new Error('config/environment.json "headless" must be a boolean.');
  }
  if (
    settings.workers !== undefined &&
    (typeof settings.workers !== 'number' || !Number.isInteger(settings.workers) || settings.workers < 1)
  ) {
    throw new Error('config/environment.json "workers" must be a positive integer.');
  }

  let url: URL;
  try {
    url = new URL(settings.baseURL);
  } catch {
    throw new Error('"baseURL" (or TEST_BASE_URL) must be a valid absolute URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('"baseURL" (or TEST_BASE_URL) must use HTTP or HTTPS.');
  }

  let login: LoginConfig | undefined;
  if (settings.login !== undefined) {
    if (!isRecord(settings.login) || typeof settings.login.path !== 'string' || settings.login.path.length === 0) {
      throw new Error('config/environment.json "login" must define a non-empty "path".');
    }
    login = { path: settings.login.path };
  }

  return {
    baseURL: url.toString().replace(/\/$/, ''),
    headless: settings.headless ?? true,
    workers: settings.workers ?? 2,
    login,
  };
}

/** Reads config/environment.json. TEST_ENV picks a named environment, and other TEST_ variables override single settings. */
export function getEnvironmentConfig(): EnvironmentConfig {
  return parseEnvironmentConfig(readConfigJson('environment.json'), process.env);
}

export function getPageLocators(pageName: string): PageLocatorConfig {
  if (!/^[A-Za-z0-9_-]+$/.test(pageName)) {
    throw new Error(`Invalid page name for locator file: ${pageName}`);
  }
  return parsePageLocators(readConfigJson('locators', `${pageName}.json`), pageName);
}

export function parseCredentials(value: unknown, variables: Variables = {}): Credentials {
  const settings = isRecord(value) ? selectEnvironment(value, variables, 'config/credentials.json').settings : {};
  const { username, password } = settings;
  if (
    typeof username !== 'string' ||
    username.length === 0 ||
    typeof password !== 'string' ||
    password.length === 0
  ) {
    throw new Error('config/credentials.json must contain non-empty "username" and "password" strings.');
  }
  return { username, password };
}

function readCredentialVariables(variables: Variables): Credentials | undefined {
  const username = readVariable(variables, 'TEST_USERNAME');
  const password = readVariable(variables, 'TEST_PASSWORD');
  if (!username && !password) {
    return undefined;
  }
  if (!username || !password) {
    throw new Error('Set both TEST_USERNAME and TEST_PASSWORD, or neither.');
  }
  return { username, password };
}

function readCredentialsFile(): unknown {
  try {
    return readConfigJson('credentials.json');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error(
        'Missing credentials. Set TEST_USERNAME and TEST_PASSWORD, or create config/credentials.json with "username" and "password".',
      );
    }
    throw error;
  }
}

/** Uses TEST_USERNAME and TEST_PASSWORD when set, otherwise config/credentials.json. */
export function getCredentials(): Credentials {
  const credentials = readCredentialVariables(process.env) ?? parseCredentials(readCredentialsFile(), process.env);
  registerSecret(credentials.username);
  registerSecret(credentials.password);
  return credentials;
}
