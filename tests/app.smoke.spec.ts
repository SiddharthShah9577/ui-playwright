import { test, expect } from '../src/fixtures';
import { loggedStep } from '../src/utils/logger';

test.describe('Configured application smoke tests', () => {
  test('home page responds successfully', async ({ app, page }) => {
    const response = await app.navigate('/');
    await loggedStep('Verify home page response is successful', () => expect(response?.ok()).toBe(true));
  });

  test('home page renders a title and visible content', async ({ app, page }) => {
    await app.navigate('/');

    await loggedStep('Verify home page body is visible', () => expect(page.locator('body')).toBeVisible());
    const title = await loggedStep('Read home page title', () => page.title());
    await loggedStep('Verify home page title is not empty', () =>
      expect(title.trim().length).toBeGreaterThan(0),
    );

    const bodyText = await loggedStep('Read home page content', () => page.locator('body').innerText());
    await loggedStep('Verify home page content is not empty', () =>
      expect(bodyText.trim().length).toBeGreaterThan(0),
    );
  });

  test('home page does not emit uncaught JavaScript errors on load', async ({ app, page }) => {
    const pageErrors: string[] = [];
    await loggedStep('Start monitoring for uncaught JavaScript errors', () => {
      page.on('pageerror', (error) => pageErrors.push(error.message));
    });

    await app.navigate('/');

    await loggedStep('Verify no uncaught JavaScript errors occurred', () => expect(pageErrors).toEqual([]));
  });
});
