# Playwright central framework

A reusable Playwright + TypeScript starter with JSON configuration, shared page actions, and report artifacts.

## Setup

```powershell
npm ci
npx playwright install chromium
Copy-Item config\credentials.example.json config\credentials.json
```

The framework is configured for UltimateQA's `https://courses.ultimateqa.com` sign-in page at `/users/sign_in`. To target another app, update `baseURL` and `login.path` in `config/environment.json`. Page locators live in separate files under `config/locators/`, named for each page (for example, `loginPage.json`). Each entry has a locator key plus `locatorName`, `locatorType`, and `locatorDetails`. Supported types are `css`, `xpath`, `text`, `label`, `placeholder`, `testId`, `role`, `altText`, and `title`. For `role`, put the role (such as `button`) in `locatorDetails` and, optionally, its visible label in `accessibleName`. Set `"headless": true` to run without a visible browser window or `"headless": false` to watch tests run. Set `workers` to a positive integer to control parallel test workers (currently `1`). Copy `config/credentials.example.json` to the ignored `config/credentials.json` and enter a test account; do not commit real credentials.

### Environments and CI

To run the same tests against several environments, add them under `environments` in `config/environment.json`. Each one overrides only the settings it lists:

```json
{
  "baseURL": "https://dev.example.com",
  "environments": {
    "staging": { "baseURL": "https://staging.example.com", "workers": 4 }
  }
}
```

`config/credentials.json` accepts the same `environments` object, with a `username` and `password` for each. An environment without its own account uses the top-level one.

| Variable | Effect |
|---|---|
| `TEST_ENV` | Selects an environment, such as `staging`. An unknown name stops the run. |
| `TEST_BASE_URL`, `TEST_HEADLESS`, `TEST_WORKERS` | Override that single setting. |
| `TEST_USERNAME`, `TEST_PASSWORD` | Replace `config/credentials.json`, for example with CI secrets. Set both. |

```powershell
$env:TEST_ENV = 'staging'; npm test
```

`login.path` is needed only by projects that use the `loginPage` fixture.

## Run

```powershell
npm test
npm run test:ui
npm run typecheck
npm run report
```

Results are written to `allure-results`. `npm run report` builds the Allure report in `allure-report` and opens it. `captureTestArtifacts` in `src/utils/screenshots-artifacts.ts` attaches a full-page screenshot, PDF, and that test's own log to each passed or failed test. A capture problem, such as a page the test already closed, is logged as a warning and does not change the test result. Playwright records a video for each test and keeps a trace on failure, except in the login tests. These artifacts are stored under `test-results` and are attached in the Allure report.

Each run gets its own folder, `Logs/YYYY-MM-DD/HH-mm-ss/`. Every test writes a separate file there, named with its worker, browser, spec file, and test name. The project name is added when it differs from the browser, and retries and repeats are numbered. `run.logs` holds entries written outside a test.

```text
Logs/2026-12-31/09-00-00/
  run.logs
  worker-0_chromium_login_application-login-user-can-sign-in.logs
  worker-1_chromium_login_application-login-user-can-sign-in_retry-1.logs
```

Entries are timestamped `[INFO]`, `[WARN]`, or `[ERROR]`, and also name the worker, browser, and test:

```text
2026-12-31T09:00:00.000Z [INFO] [worker=0] [browser=chromium] [test=Application login > user can sign in] STEP PASS: Click Sign in button
```

Every `loggedStep` also appears as a named step in the Allure report, and a failed one points to the line in your test or page object. Step starts/passes and test lifecycle use INFO; retries, skipped tests, and browser console warnings use WARN; failed steps, failed tests, uncaught browser errors, and browser console errors use ERROR. Values loaded from `config/credentials.json` and values passed to `fill()` are redacted from the log. Call `registerSecret(value)` from `src/utils/logger.ts` to redact any other secret.

The Allure report shows the value of every normal `fill()`, so enter credentials with `fillSecret(locator, value)` from `src/utils/fill-secret.ts`, as `LoginPage` does. After each test, the framework clears those fields so failure snapshots don't contain the values either. Screenshots and videos can still show a username. Traces also record typed values: add `test.use({ trace: 'off' })` at the top of any spec file that signs in, as `tests/login.spec.ts` does.

## Example UI coverage

The application tests run against the real application configured by `baseURL`; they do not mock or intercept pages. `tests/app.smoke.spec.ts` covers:

- Successful response from the application home page
- Non-empty page title and visible page content
- Uncaught JavaScript errors during initial page load

`tests/login.spec.ts` checks the configured login controls and signs in with the test account from `config/credentials.json`, verifying that the browser leaves the sign-in route after submission. UltimateQA may present its own anti-bot verification; the tests do not attempt to bypass it. Tests use isolated browser contexts and the shared `app` fixture.

The specs in `tests/framework` check the shared framework code using inline pages, without the network or credentials. Run them alone with `npx playwright test tests/framework`.

## Reusable page objects

Use the shared page-object fixtures from `src/fixtures.ts`. UltimateQA's login locators are centralized in `config/locators/loginPage.json` and resolved by `src/pages/common/locator-factory.ts`:

```ts
import { test, expect } from '../src/fixtures';

test('sign in', async ({ loginPage, page }) => {
  await loginPage.goto();
  await loginPage.expectFormVisible();
  await loginPage.signIn();
  await expect(page).not.toHaveURL(/\/users\/sign_in/);
});
```

`LoginPage` exposes the email, password, and submit locators for focused assertions. `PageActions` provides generic navigation, locator, fill, click, and visibility helpers. Add a separate page object under `src/pages` for each application page so its locators and actions stay centralized.

## Shared UI and API utilities

The `ui` fixture has ready-made, logged actions for any element, so most tests need no new page object. Every action takes a selector, a Playwright locator, or an entry from `config/locators`:

```ts
test('sign-in form accepts input', async ({ ui }) => {
  await ui.navigate('/users/sign_in');
  await ui.fill(ui.element('loginPage', 'emailInput'), 'someone@example.com'); // JSON locator
  await ui.expectEnabled('button[type="submit"]'); // selector
});
```

| Group | Actions |
|---|---|
| Mouse | `click`, `doubleClick`, `rightClick`, `hover`, `dragTo`, `scrollIntoView` |
| Text | `fill`, `fillSecret`, `typeText`, `clear`, `press`, `focus`, `blur` |
| Form controls | `check`, `uncheck`, `selectOption`, `uploadFile` |
| Read | `getText`, `getAllTexts`, `getValue`, `getAttribute`, `isVisible` |
| Wait and verify | `waitForVisible`, `waitForHidden`, `waitForURL`, `expectVisible`, `expectEnabled`, `expectDisabled`, `expectChecked`, `expectUnchecked`, `expectText`, `expectContainsText`, `expectValue`, `expectCount` |
| Page | `navigate`, `waitForDownload`, `openPopup`, `handleDialog`, `frameLocator` |

These methods use Playwright's auto-waiting behavior rather than fixed sleeps, except `isVisible`, which checks immediately. For an element inside an iframe, pass `ui.frameLocator('iframe').locator('input')`.

The `api` fixture wraps Playwright's API request context with logged `get`, `post`, `put`, `patch`, and `delete` methods. Use it to arrange or clean up test data through your application's supported API. The log shows each request's address and response status, without the query, which can hold secrets. A test that uses only `api` starts no browser.

For accessibility checks, use the included `@axe-core/playwright` audit utility:

```ts
import { expectNoAccessibilityViolations } from '../src/utils/accessibility-audit';

await expectNoAccessibilityViolations(page);
```

Its error lists the elements that break each rule.

Page objects can extend `BasePage` to read typed JSON test data from `test-data/`:

```ts
import type { Page } from '@playwright/test';
import { BasePage } from '../src/pages/common/base-page';

interface SearchTestData {
  query: string;
}

class SearchPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  loadTestData(): SearchTestData {
    return this.readTestData<SearchTestData>('search/basic-query.json');
  }
}
```

Keep test-data JSON files under `test-data/`; paths that escape that directory are rejected. Keep passwords and other secrets in the ignored `config/credentials.json`, not in test-data fixtures.

## Use it in another project

Each application has its own repository and installs this one from GitHub:

```json
"devDependencies": {
  "@playwright/test": "1.66.1",
  "playwright-central-framework": "git+https://github.com/SiddharthShah9577/ui-playwright.git#v1.1.0"
}
```

```ts
import { test, expect } from 'playwright-central-framework/fixtures';
import { BasePage } from 'playwright-central-framework/pages/common/base-page';
import { loggedStep } from 'playwright-central-framework/utils/logger';
```

Extend the shared Playwright configuration in the project's `playwright.config.ts`, passing only what differs:

```ts
import { createPlaywrightConfig } from 'playwright-central-framework/playwright-config';

export default createPlaywrightConfig({ timeout: 60_000, use: { video: 'off' } });
```

`use` is merged with the shared settings, while `projects` and `reporter` replace them. The Allure reporter is added when the project has `allure-playwright` installed.

- npm builds `dist` during the installation, because Playwright does not compile TypeScript inside `node_modules`.
- `config/`, `test-data/` and `Logs/` are read from the project that runs the tests, so every application keeps its own.
- `npx allure-report [folder]` builds and opens that project's report.
- GitHub runs the type check, the framework tests and `sample-project`, which installs the framework as another project would, on every pull request, on `main` and on version tags.
- To release a change: raise `version` in `package.json`, commit, then push a tag with the same number, such as `v1.2.0`. A project gets it when its `package.json` names the new tag.
- While this repository is private, everybody who installs it needs read access to it on GitHub.
