import { resolve, sep } from 'node:path';
import { expect, test } from '../../src/fixtures';
import { expectNoAccessibilityViolations } from '../../src/utils/accessibility-audit';

const getFailure = (action: Promise<unknown>): Promise<Error> =>
  action.then(
    () => Promise.reject(new Error('Expected the action to fail.')),
    (cause: Error) => cause,
  );

test.describe('Failure details', () => {
  test('failed actions and checks point to the test, not to the framework', async ({ page, ui }) => {
    await page.setContent('<p>x</p><img src="x">');
    page.setDefaultTimeout(200);
    for (const failure of [
      await getFailure(ui.click('#missing')),
      await getFailure(ui.expectText('p', 'y')),
      await getFailure(expectNoAccessibilityViolations(page)),
    ]) {
      const frames = (failure.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
      expect(frames[0]).toContain(__filename);
      expect(frames.join('\n')).not.toContain(resolve('src') + sep);
    }
  });

  test('accessibility errors list the failing elements', async ({ page }) => {
    await page.setContent(`<img id="logo" src="x">${'<img src="y">'.repeat(11)}`);
    const { message } = await getFailure(expectNoAccessibilityViolations(page));
    expect(message).toContain('image-alt');
    expect(message).toContain('  - #logo');
    expect(message).toContain('  - and 2 more');
  });
});
