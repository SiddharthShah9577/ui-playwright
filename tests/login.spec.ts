import { expect, test } from '../src/fixtures';
import { loggedStep } from '../src/utils/logger';

// Traces record typed values, so keep them off wherever real credentials are entered.
test.use({ trace: 'off' });

test.describe('Application login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('login page displays email, password, and submit controls', async ({ loginPage }) => {
    await loginPage.expectFormVisible();
  });

  test('user can sign in with configured credentials', async ({ loginPage, page }) => {
    await loginPage.signIn();
    await loggedStep('Verify sign-in leaves the login route', () =>
      expect.poll(() => new URL(page.url()).pathname).not.toBe(loginPage.path),
    );
  });
});
