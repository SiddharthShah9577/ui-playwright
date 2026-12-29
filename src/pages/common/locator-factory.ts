import type { Locator, Page } from '@playwright/test';
import type { LocatorDefinition } from '../../config';

export function createConfiguredLocator(page: Page, definition: LocatorDefinition): Locator {
  switch (definition.locatorType) {
    case 'css':
      return page.locator(definition.locatorDetails);
    case 'xpath':
      return page.locator(`xpath=${definition.locatorDetails}`);
    case 'text':
      return page.getByText(definition.locatorDetails);
    case 'label':
      return page.getByLabel(definition.locatorDetails);
    case 'placeholder':
      return page.getByPlaceholder(definition.locatorDetails);
    case 'testId':
      return page.getByTestId(definition.locatorDetails);
    default:
      throw new Error(`Unsupported locator type: ${definition.locatorType}`);
  }
}
