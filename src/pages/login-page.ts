import { expect, type Locator, type Page } from '@playwright/test';
import { getCredentials, getEnvironmentConfig, getPageLocators } from '../config';
import { fillSecret } from '../utils/fill-secret';
import { loggedStep } from '../utils/logger';
import { BasePage } from './common/base-page';
import { createConfiguredLocator } from './common/locator-factory';

export class LoginPage extends BasePage {
  readonly path: string;
  readonly url: string;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  private readonly emailLocatorName: string;
  private readonly passwordLocatorName: string;
  private readonly submitLocatorName: string;

  constructor(page: Page) {
    super(page);
    const config = getEnvironmentConfig();
    const { login } = config;
    if (!login) {
      throw new Error('The login page needs "login.path" in config/environment.json.');
    }
    this.path = login.path;
    this.url = new URL(login.path, config.baseURL).toString();
    const locators = getPageLocators('loginPage');
    this.emailLocatorName = locators.emailInput.locatorName;
    this.passwordLocatorName = locators.passwordInput.locatorName;
    this.submitLocatorName = locators.submitButton.locatorName;
    this.emailInput = createConfiguredLocator(page, locators.emailInput);
    this.passwordInput = createConfiguredLocator(page, locators.passwordInput);
    this.submitButton = createConfiguredLocator(page, locators.submitButton);
  }

  async goto(): Promise<void> {
    await loggedStep(`Open login page ${this.url}`, () => this.page.goto(this.url));
  }

  async expectFormVisible(): Promise<void> {
    await loggedStep(`Verify ${this.emailLocatorName} is visible`, () => expect(this.emailInput).toBeVisible());
    await loggedStep(`Verify ${this.passwordLocatorName} is visible`, () =>
      expect(this.passwordInput).toBeVisible(),
    );
    await loggedStep(`Verify ${this.submitLocatorName} is visible`, () =>
      expect(this.submitButton).toBeVisible(),
    );
  }

  async signIn(): Promise<void> {
    const { username, password } = await loggedStep('Load configured sign-in credentials', getCredentials);
    await loggedStep(`Fill ${this.emailLocatorName}`, () => fillSecret(this.emailInput, username));
    await loggedStep(`Fill ${this.passwordLocatorName}`, () => fillSecret(this.passwordInput, password));
    await loggedStep(`Click ${this.submitLocatorName}`, () => this.submitButton.click());
  }
}
