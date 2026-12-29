import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { loggedStep } from './logger';

export async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  await loggedStep('Run WCAG 2.1 A/AA accessibility audit', async () => {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    if (results.violations.length > 0) {
      const summary = results.violations
        .map((violation) => `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}`)
        .join('\n');
      throw new Error(`Accessibility violations found:\n${summary}`);
    }
  });
}
