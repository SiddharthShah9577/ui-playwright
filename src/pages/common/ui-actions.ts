import { expect, type Download, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { fillSecret } from '../../utils/fill-secret';
import { loggedStep } from '../../utils/logger';
import { PageActions, type Target } from './page-actions';

/** Ready-made actions for any element. Every `target` can be a selector or a locator. */
export class UiActions extends PageActions {
  // Mouse

  async doubleClick(target: Target): Promise<void> {
    await loggedStep(`Double-click ${target}`, () => this.locator(target).dblclick());
  }

  async rightClick(target: Target): Promise<void> {
    await loggedStep(`Right-click ${target}`, () => this.locator(target).click({ button: 'right' }));
  }

  async hover(target: Target): Promise<void> {
    await loggedStep(`Hover over ${target}`, () => this.locator(target).hover());
  }

  async dragTo(source: Target, target: Target): Promise<void> {
    await loggedStep(`Drag ${source} to ${target}`, () => this.locator(source).dragTo(this.locator(target)));
  }

  async scrollIntoView(target: Target): Promise<void> {
    await loggedStep(`Scroll ${target} into view`, () => this.locator(target).scrollIntoViewIfNeeded());
  }

  // Keyboard and text

  async clear(target: Target): Promise<void> {
    await loggedStep(`Clear ${target}`, () => this.locator(target).clear());
  }

  /** Types one key at a time, for fields that react to each key press. Otherwise use `fill`. */
  async typeText(target: Target, text: string): Promise<void> {
    await loggedStep(`Type into ${target}`, () => this.locator(target).pressSequentially(text));
  }

  /** Fills a password or other secret without showing it in the log or HTML report. */
  async fillSecret(target: Target, value: string): Promise<void> {
    await loggedStep(`Fill secret in ${target}`, () => fillSecret(this.locator(target), value));
  }

  async press(target: Target, key: string): Promise<void> {
    await loggedStep(`Press ${key} on ${target}`, () => this.locator(target).press(key));
  }

  async focus(target: Target): Promise<void> {
    await loggedStep(`Focus ${target}`, () => this.locator(target).focus());
  }

  async blur(target: Target): Promise<void> {
    await loggedStep(`Remove focus from ${target}`, () => this.locator(target).blur());
  }

  // Form controls

  async check(target: Target): Promise<void> {
    await loggedStep(`Check ${target}`, () => this.locator(target).check());
  }

  async uncheck(target: Target): Promise<void> {
    await loggedStep(`Uncheck ${target}`, () => this.locator(target).uncheck());
  }

  /** Selects by value, or by `{ label }` or `{ index }`. Pass an array to select several. */
  async selectOption(target: Target, option: Parameters<Locator['selectOption']>[0]): Promise<string[]> {
    return loggedStep(`Select option in ${target}`, () => this.locator(target).selectOption(option));
  }

  async uploadFile(target: Target, filePaths: string | string[]): Promise<void> {
    await loggedStep(`Upload file using ${target}`, () => this.locator(target).setInputFiles(filePaths));
  }

  // Read from the page

  async getText(target: Target): Promise<string> {
    return loggedStep(`Read text of ${target}`, () => this.locator(target).innerText());
  }

  async getAllTexts(target: Target): Promise<string[]> {
    return loggedStep(`Read all texts of ${target}`, () => this.locator(target).allInnerTexts());
  }

  async getValue(target: Target): Promise<string> {
    return loggedStep(`Read value of ${target}`, () => this.locator(target).inputValue());
  }

  async getAttribute(target: Target, name: string): Promise<string | null> {
    return loggedStep(`Read ${name} of ${target}`, () => this.locator(target).getAttribute(name));
  }

  /** Checks right now, without waiting. Use `expectVisible` to wait for an element. */
  async isVisible(target: Target): Promise<boolean> {
    return loggedStep(`Check whether ${target} is visible`, () => this.locator(target).isVisible());
  }

  // Wait and verify. These retry until they pass or time out.

  async waitForVisible(target: Target): Promise<void> {
    await loggedStep(`Wait for ${target} to be visible`, () => expect(this.locator(target)).toBeVisible());
  }

  async waitForHidden(target: Target): Promise<void> {
    await loggedStep(`Wait for ${target} to be hidden`, () => expect(this.locator(target)).toBeHidden());
  }

  async waitForURL(url: string | RegExp): Promise<void> {
    await loggedStep('Wait for expected URL', () => this.page.waitForURL(url));
  }

  async expectEnabled(target: Target): Promise<void> {
    await loggedStep(`Expect ${target} to be enabled`, () => expect(this.locator(target)).toBeEnabled());
  }

  async expectDisabled(target: Target): Promise<void> {
    await loggedStep(`Expect ${target} to be disabled`, () => expect(this.locator(target)).toBeDisabled());
  }

  async expectChecked(target: Target): Promise<void> {
    await loggedStep(`Expect ${target} to be checked`, () => expect(this.locator(target)).toBeChecked());
  }

  async expectUnchecked(target: Target): Promise<void> {
    await loggedStep(`Expect ${target} to be unchecked`, () => expect(this.locator(target)).not.toBeChecked());
  }

  async expectText(target: Target, text: string | RegExp): Promise<void> {
    await loggedStep(`Expect text of ${target}`, () => expect(this.locator(target)).toHaveText(text));
  }

  async expectContainsText(target: Target, text: string | RegExp): Promise<void> {
    await loggedStep(`Expect ${target} to contain text`, () => expect(this.locator(target)).toContainText(text));
  }

  async expectValue(target: Target, value: string | RegExp): Promise<void> {
    await loggedStep(`Expect value of ${target}`, () => expect(this.locator(target)).toHaveValue(value));
  }

  async expectCount(target: Target, count: number): Promise<void> {
    await loggedStep(`Expect ${count} of ${target}`, () => expect(this.locator(target)).toHaveCount(count));
  }

  // Downloads, popups, dialogs and iframes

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
      // The action can block until the dialog closes, so handle the dialog while the action runs.
      const dialogHandled = this.page
        .waitForEvent('dialog')
        .then((dialog) => (decision === 'accept' ? dialog.accept(promptText) : dialog.dismiss()));
      await Promise.all([dialogHandled, action()]);
    });
  }

  frameLocator(selector: string): FrameLocator {
    return this.page.frameLocator(selector);
  }
}
