import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { loggedStep } from './logger';

const MAX_LISTED_ELEMENTS = 10;

export async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  await loggedStep('Run WCAG 2.1 A/AA accessibility audit', async () => {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    if (results.violations.length > 0) {
      const summary = results.violations
        .map((violation) => {
          // A nested target is a path through shadow DOM; several entries are a path through iframes.
          const elements = violation.nodes.map((node) => `  - ${node.target.flat().join(' >> ')}`);
          const hidden = elements.length - MAX_LISTED_ELEMENTS;
          return [
            `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}`,
            ...elements.slice(0, MAX_LISTED_ELEMENTS),
            ...(hidden > 0 ? [`  - and ${hidden} more`] : []),
          ].join('\n');
        })
        .join('\n');
      throw new Error(`Accessibility violations found:\n${summary}`);
    }
  });
}
