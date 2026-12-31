import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parsePageLocators } from '../../src/config';
import { expect, test } from '../../src/fixtures';
import { createConfiguredLocator } from '../../src/pages/common/locator-factory';
import { getLogFilePath } from '../../src/utils/logger';

test.describe('Element actions', () => {
  test.use({ actionTimeout: 2_000 });

  test('mouse actions reach the element', async ({ page, ui }) => {
    await page.setContent(`<button>Go</button><output></output><script>
      for (const type of ['click', 'dblclick', 'contextmenu', 'mouseover']) {
        document.querySelector('button').addEventListener(type, () => {
          document.querySelector('output').textContent += type + ' ';
        });
      }
    </script>`);
    await ui.hover('button');
    await ui.expectText('output', 'mouseover');
    await ui.click('button');
    await ui.expectText('output', 'mouseover click');
    await ui.rightClick('button');
    await ui.expectText('output', 'mouseover click contextmenu');
    await ui.doubleClick('button');
    await ui.expectContainsText('output', 'dblclick');
  });

  test('text input actions change the value', async ({ page, ui }) => {
    await page.setContent('<input>');
    await ui.fill('input', 'one');
    await ui.expectValue('input', 'one');
    await ui.clear('input');
    await ui.expectValue('input', '');
    await ui.typeText('input', 'two');
    await ui.press('input', 'Backspace');
    expect(await ui.getValue('input')).toBe('tw');
    await ui.fillSecret('input', 'dummy-action-secret');
    await ui.expectValue('input', 'dummy-action-secret');
  });

  test('focus and blur move the focus', async ({ page, ui }) => {
    await page.setContent('<input>');
    await ui.focus('input');
    await expect(page.locator('input')).toBeFocused();
    await ui.blur('input');
    await expect(page.locator('input')).not.toBeFocused();
  });

  test('checkbox and dropdown actions change the selection', async ({ page, ui }) => {
    await page.setContent(
      '<input type="checkbox"><select multiple><option value="a">Apple</option><option value="b">Pear</option></select>',
    );
    await ui.check('input');
    await ui.expectChecked('input');
    await ui.uncheck('input');
    await ui.expectUnchecked('input');
    expect(await ui.selectOption('select', { label: 'Pear' })).toEqual(['b']);
    expect(await ui.selectOption('select', ['a', 'b'])).toEqual(['a', 'b']);
  });

  test('uploadFile accepts several files', async ({ page, ui }) => {
    await page.setContent('<input type="file" multiple>');
    await ui.uploadFile('input', ['package.json', 'tsconfig.json']);
    expect(await page.locator('input').evaluate((element: HTMLInputElement) => element.files?.length)).toBe(2);
  });

  test('dragTo drops the source on the target', async ({ page, ui }) => {
    await page.setContent(`<div id="from" draggable="true">Item</div><div id="to" style="height:80px">Drop</div><script>
      const to = document.querySelector('#to');
      to.addEventListener('dragover', (event) => event.preventDefault());
      to.addEventListener('drop', () => { to.textContent = 'Dropped'; });
    </script>`);
    await ui.dragTo('#from', page.locator('#to'));
    await ui.expectText('#to', 'Dropped');
  });

  test('scrollIntoView brings the element into the viewport', async ({ page, ui }) => {
    await page.setContent('<div style="height:3000px"></div><p>End</p>');
    await expect(page.locator('p')).not.toBeInViewport();
    await ui.scrollIntoView('p');
    await expect(page.locator('p')).toBeInViewport();
  });

  test('read actions return element details', async ({ page, ui }) => {
    await page.setContent('<ul><li title="first">One</li><li>Two</li></ul>');
    expect(await ui.getText('li >> nth=0')).toBe('One');
    expect(await ui.getAllTexts('li')).toEqual(['One', 'Two']);
    expect(await ui.getAttribute('li >> nth=0', 'title')).toBe('first');
    expect(await ui.isVisible('li >> nth=0')).toBe(true);
    expect(await ui.isVisible('table')).toBe(false);
    await ui.expectCount('li', 2);
  });

  test('state checks tell enabled and disabled elements apart', async ({ page, ui }) => {
    await page.setContent('<button>On</button><input disabled>');
    await ui.expectEnabled('button');
    await ui.expectDisabled('input');
  });

  test('actions accept JSON locators and log their names', async ({ page, ui }) => {
    await page.setContent('<input type="email">');
    await ui.fill(ui.element('loginPage', 'emailInput'), 'someone');
    await ui.expectValue('input', 'someone');
    expect(readFileSync(getLogFilePath(), 'utf8')).toContain('STEP PASS: Fill Email input');
  });

  test('an unknown JSON locator key is reported clearly', ({ ui }) => {
    expect(() => ui.element('loginPage', 'missing')).toThrow('Locator "loginPage.missing" is not defined');
  });

  test('actions work on elements inside an iframe', async ({ page, ui }) => {
    await page.setContent('<iframe srcdoc="<input>"></iframe>');
    await ui.fill(ui.frameLocator('iframe').locator('input'), 'inside');
    await ui.expectValue(ui.frameLocator('iframe').locator('input'), 'inside');
  });

  test('role, altText and title locator types find elements', async ({ page }) => {
    await page.setContent('<button>Save</button><button>Cancel</button><img alt="Logo"><p title="Tip">x</p>');
    const locators = parsePageLocators(
      {
        cancel: { locatorName: 'Cancel', locatorType: 'role', locatorDetails: 'button', accessibleName: 'Cancel' },
        logo: { locatorName: 'Logo', locatorType: 'altText', locatorDetails: 'Logo' },
        tip: { locatorName: 'Tip', locatorType: 'title', locatorDetails: 'Tip' },
      },
      'sample',
    );
    await expect(createConfiguredLocator(page, locators.cancel)).toHaveText('Cancel');
    await expect(createConfiguredLocator(page, locators.logo)).toHaveCount(1);
    await expect(createConfiguredLocator(page, locators.tip)).toHaveText('x');
  });
});

// Repeated in more than one spec file on purpose: shared hooks once ran only for the first file in each worker.
test('test lifecycle logging runs in this file', ({}, testInfo) => {
  expect(readFileSync(getLogFilePath(), 'utf8')).toContain(`TEST START: ${testInfo.title} | file=${basename(testInfo.file)}`);
});
