import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { loggedStep } from '../../utils/logger';
import { getConfiguredLocator } from './locator-factory';

/** A selector string, or any Playwright locator, including those from `element()`. */
export type Target = string | Locator;

export class PageActions {
  constructor(protected readonly page: Page) {}

  async navigate(path: string): Promise<Response | null> {
    return loggedStep(`Navigate to ${path}`, () => this.page.goto(path));
  }

  locator(target: Target): Locator {
    return typeof target === 'string' ? this.page.locator(target) : target;
  }

  /** Gets a locator from config/locators/<pageName>.json. */
  element(pageName: string, key: string): Locator {
    return getConfiguredLocator(this.page, pageName, key);
  }

  async click(target: Target, options?: Parameters<Locator['click']>[0]): Promise<void> {
    await loggedStep(`Click ${target}`, () => this.locator(target).click(options));
  }

  async fill(target: Target, value: string): Promise<void> {
    await loggedStep(`Fill ${target}`, () => this.locator(target).fill(value));
  }

  async expectVisible(target: Target): Promise<void> {
    await loggedStep(`Expect ${target} to be visible`, () => expect(this.locator(target)).toBeVisible());
  }
}
