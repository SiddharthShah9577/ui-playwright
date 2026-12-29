import { expect, type Download, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { loggedStep } from '../../utils/logger';

export class UiActions {
  constructor(private readonly page: Page) {}

  locator(selector: string): Locator {
    return this.page.locator(selector);
  }

  async waitForVisible(selector: string): Promise<void> {
    await loggedStep(`Wait for ${selector} to be visible`, () => expect(this.locator(selector)).toBeVisible());
  }

  async waitForHidden(selector: string): Promise<void> {
    await loggedStep(`Wait for ${selector} to be hidden`, () => expect(this.locator(selector)).toBeHidden());
  }

  async waitForURL(url: string | RegExp): Promise<void> {
    await loggedStep('Wait for expected URL', () => this.page.waitForURL(url));
  }

  async selectOption(selector: string, value: string): Promise<string[]> {
    return loggedStep(`Select option in ${selector}`, () => this.locator(selector).selectOption(value));
  }

  async check(selector: string): Promise<void> {
    await loggedStep(`Check ${selector}`, () => this.locator(selector).check());
  }

  async uncheck(selector: string): Promise<void> {
    await loggedStep(`Uncheck ${selector}`, () => this.locator(selector).uncheck());
  }

  async uploadFile(selector: string, filePath: string): Promise<void> {
    await loggedStep(`Upload file using ${selector}`, () => this.locator(selector).setInputFiles(filePath));
  }

  async waitForDownload(action: () => Promise<unknown>): Promise<Download> {
    return loggedStep('Wait for file download', async () => {
      const download = this.page.waitForEvent('download');
      await action();
      return download;
    });
  }

  async openPopup(action: () => Promise<unknown>): Promise<Page> {
    return loggedStep('Wait for popup page', async () => {
      const popup = this.page.waitForEvent('popup');
      await action();
      return popup;
    });
  }

  async handleDialog(
    action: () => Promise<unknown>,
    decision: 'accept' | 'dismiss' = 'accept',
    promptText?: string,
  ): Promise<void> {
    await loggedStep(`Handle browser dialog: ${decision}`, async () => {
      const dialogEvent = this.page.waitForEvent('dialog');
      await action();
      const dialog = await dialogEvent;
      if (decision === 'accept') {
        await dialog.accept(promptText);
      } else {
        await dialog.dismiss();
      }
    });
  }

  frameLocator(selector: string): FrameLocator {
    return this.page.frameLocator(selector);
  }
}
