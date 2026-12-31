import type { Locator, Page } from '@playwright/test';
import { getPageLocators, type LocatorDefinition } from '../../config';

/** Finds an entry in config/locators/<pageName>.json, for example ('loginPage', 'emailInput'). */
export function getConfiguredLocator(page: Page, pageName: string, key: string): Locator {
  const locators = getPageLocators(pageName);
  if (!Object.hasOwn(locators, key)) {
    throw new Error(`Locator "${pageName}.${key}" is not defined in config/locators/${pageName}.json.`);
  }
  return createConfiguredLocator(page, locators[key]);
}

/** Creates the locator and labels it with locatorName in logs and reports. */
export function createConfiguredLocator(page: Page, definition: LocatorDefinition): Locator {
  return resolveLocator(page, definition).describe(definition.locatorName);
}

function resolveLocator(page: Page, definition: LocatorDefinition): Locator {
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
    case 'role':
      return page.getByRole(definition.locatorDetails as Parameters<Page['getByRole']>[0], {
        name: definition.accessibleName,
      });
    case 'altText':
      return page.getByAltText(definition.locatorDetails);
    case 'title':
      return page.getByTitle(definition.locatorDetails);
    default:
      throw new Error(`Unsupported locator type: ${definition.locatorType}`);
  }
}
