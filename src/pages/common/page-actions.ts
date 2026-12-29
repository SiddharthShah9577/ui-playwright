import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { loggedStep } from '../../utils/logger';

export class PageActions {
  constructor(private readonly page: Page) {}

  async navigate(path: string): Promise<Response | null> {
    return loggedStep(`Navigate to ${path}`, () => this.page.goto(path));
  }

  locator(selector: string): Locator {
    return this.page.locator(selector);
  }

  async click(selector: string): Promise<void> {
    await loggedStep(`Click ${selector}`, () => this.locator(selector).click());
  }

  async fill(selector: string, value: string): Promise<void> {
    await loggedStep(`Fill ${selector}`, () => this.locator(selector).fill(value));
  }

  async expectVisible(selector: string): Promise<void> {
    await loggedStep(`Expect ${selector} to be visible`, () => expect(this.locator(selector)).toBeVisible());
  }
}
