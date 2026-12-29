import type { Page } from '@playwright/test';
import { readTestData } from '../../utils/test-data-reader';

export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  protected readTestData<T>(fileName: string): T {
    return readTestData<T>(fileName);
  }
}
