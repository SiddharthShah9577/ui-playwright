import type { Page, TestInfo } from '@playwright/test';
import { getLogFilePath, loggedStep } from './logger';

export interface TestArtifactOptions {
  attachLog?: boolean;
}

export async function captureTestArtifacts(
  page: Page,
  testInfo: TestInfo,
  options: TestArtifactOptions = {},
): Promise<void> {
  const outcome = testInfo.status ?? 'unknown';
  const screenshotPath = testInfo.outputPath(`${outcome}.png`);
  const pdfPath = testInfo.outputPath(`${outcome}.pdf`);

  await loggedStep('Verify page is available for artifact capture', () => {
    if (page.isClosed()) {
      throw new Error(`Cannot capture test artifacts because the page was closed: ${testInfo.title}`);
    }
  });

  await loggedStep(`Capture ${outcome} screenshot`, () =>
    page.screenshot({ path: screenshotPath, fullPage: true }),
  );
  await loggedStep(`Attach ${outcome} screenshot to report`, () =>
    testInfo.attach(`screenshot-${outcome}`, {
      path: screenshotPath,
      contentType: 'image/png',
    }),
  );

  await loggedStep(`Capture ${outcome} PDF`, () => page.pdf({ path: pdfPath, printBackground: true }));
  await loggedStep(`Attach ${outcome} PDF to report`, () =>
    testInfo.attach(`pdf-${outcome}`, {
      path: pdfPath,
      contentType: 'application/pdf',
    }),
  );

  if (options.attachLog !== false) {
    await loggedStep('Attach run log to report', () =>
      testInfo.attach('playwright-log', {
        path: getLogFilePath(),
        contentType: 'text/plain',
      }),
    );
  }
}
