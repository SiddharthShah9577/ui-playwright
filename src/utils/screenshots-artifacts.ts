import type { Page, TestInfo } from '@playwright/test';
import { getLogFilePath, info, warn } from './logger';

export interface TestArtifactOptions {
  attachLog?: boolean;
}

/** Artifacts are diagnostic, so a capture problem must not change the test result. */
async function tryCapture(description: string, capture: () => Promise<void>): Promise<void> {
  try {
    await capture();
    info(`Captured ${description}`);
  } catch (cause) {
    warn(`Could not capture ${description}: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
}

export async function captureTestArtifacts(
  page: Page,
  testInfo: TestInfo,
  options: TestArtifactOptions = {},
): Promise<void> {
  const outcome = testInfo.status ?? 'unknown';
  const screenshotPath = testInfo.outputPath(`${outcome}.png`);
  const pdfPath = testInfo.outputPath(`${outcome}.pdf`);

  if (page.isClosed()) {
    warn(`Skipped screenshot and PDF because the page was closed: ${testInfo.title}`);
  } else {
    await tryCapture(`${outcome} screenshot`, async () => {
      await page.screenshot({ path: screenshotPath, fullPage: true });
      await testInfo.attach(`screenshot-${outcome}`, { path: screenshotPath, contentType: 'image/png' });
    });
    await tryCapture(`${outcome} PDF`, async () => {
      await page.pdf({ path: pdfPath, printBackground: true });
      await testInfo.attach(`pdf-${outcome}`, { path: pdfPath, contentType: 'application/pdf' });
    });
  }

  if (options.attachLog !== false) {
    await attachTestLog(testInfo);
  }
}

export async function attachTestLog(testInfo: TestInfo): Promise<void> {
  await tryCapture('test log', () =>
    testInfo.attach('playwright-log', { path: getLogFilePath(), contentType: 'text/plain' }),
  );
}
