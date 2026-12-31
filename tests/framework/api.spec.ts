import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, test } from '../../src/fixtures';
import { getLogFilePath } from '../../src/utils/logger';

// This browser cannot start, so the test passes only if no browser is needed.
test.use({ launchOptions: { executablePath: resolve('no-such-browser') } });

test('API requests are logged with address and status, without a browser', async ({ api }) => {
  const server = createServer((_request, response) => response.writeHead(503).end());
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    await api.get(`http://user:dummy-pass@${host}/orders?token=dummy-token`);
  } finally {
    server.close();
  }
  const log = readFileSync(getLogFilePath(), 'utf8');
  expect(log).toContain(`STEP START: Send API GET request to http://${host}/orders\n`);
  expect(log).toContain(`API GET http://${host}/orders responded 503 Service Unavailable`);
  expect(log).not.toMatch(/dummy-(pass|token)/);
});
