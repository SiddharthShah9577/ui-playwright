import { createPlaywrightConfig } from 'playwright-central-framework/playwright-config';

export default createPlaywrightConfig({ use: { actionTimeout: 2_000 } });
