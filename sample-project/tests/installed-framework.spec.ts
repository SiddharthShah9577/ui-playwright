import { expect, test } from 'playwright-central-framework/fixtures';
import { BasePage } from 'playwright-central-framework/pages/common/base-page';
import { expectNoAccessibilityViolations } from 'playwright-central-framework/utils/accessibility-audit';

// Uses inline pages only, so it needs no network.
class SamplePage extends BasePage {
  async open(): Promise<void> {
    await this.page.setContent('<html lang="en"><title>Sample</title><main><h1>Sample</h1></main></html>');
  }
}

test('shared fixtures, pages and utilities work once installed', async ({ page, ui }) => {
  await new SamplePage(page).open();
  await ui.expectText('h1', 'Sample');
  await expectNoAccessibilityViolations(page);
});

test('a failed action points to this file', async ({ ui }) => {
  const failure = await ui.click('#missing').then(
    () => undefined,
    (cause: Error) => cause,
  );
  expect(failure?.stack).toContain(__filename);
});

test('the shared config reads this project\'s settings', ({ baseURL, headless }) => {
  expect(baseURL).toBe('https://example.com');
  expect(headless).toBe(process.env.TEST_HEADLESS !== 'false');
});
