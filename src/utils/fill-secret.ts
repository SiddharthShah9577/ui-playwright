import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { registerSecret } from './logger';

const secretFields = new WeakMap<Page, Locator[]>();

/**
 * Fills an input without exposing the value in the HTML report.
 * Playwright titles each `locator.fill()` step with the typed value, so set the value in the page instead.
 * Traces still record the value: keep `trace` off in tests that use real credentials.
 */
export async function fillSecret(locator: Locator, value: string): Promise<void> {
  registerSecret(value);
  const page = locator.page();
  secretFields.set(page, [...(secretFields.get(page) ?? []), locator]);
  await expect(locator).toBeVisible();
  await expect(locator).toBeEditable();
  await locator.evaluate((element, secret) => {
    if (!(element instanceof HTMLInputElement)) {
      throw new Error('fillSecret requires an <input> element.');
    }
    element.focus();
    // The native setter lets frameworks such as React detect the change.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(element, secret);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

/** Keeps secret values out of the page snapshot that Playwright adds to the report when a test fails. */
export async function clearSecretFields(page: Page, testInfo: TestInfo): Promise<void> {
  const fields = secretFields.get(page);
  if (!fields) {
    return;
  }

  // Failed assertions carry a snapshot taken before this point. Without it, Playwright takes a new one later.
  for (const testError of testInfo.errors) {
    delete (testError as { errorContext?: string }).errorContext;
  }
  if (page.isClosed()) {
    return;
  }
  for (const field of fields) {
    await field.evaluateAll((elements) => {
      for (const element of elements) {
        if (element instanceof HTMLInputElement) {
          element.value = '';
        }
      }
    });
  }
}
