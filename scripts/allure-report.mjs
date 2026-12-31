#!/usr/bin/env node
// Builds the Allure report and opens it: node scripts/allure-report.mjs [folder] [--no-open]
// To open the last report without building it again: node scripts/allure-report.mjs [folder] --open-only
// Allure's page reports each visit to Google Analytics and has no setting for that, so those scripts are removed.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith('--')) ?? '.';
const report = join(folder, 'allure-report');
const allure = (...options) => {
  const { status } = spawnSync(process.execPath, ['node_modules/allure/cli.js', ...options], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};

if (args.includes('--open-only')) {
  if (!existsSync(join(report, 'index.html'))) throw new Error(`${report} has no finished report. Build it first.`);
  allure('open', report, '--host', '127.0.0.1'); // Runs until it is stopped with Ctrl+C.
  process.exit();
}
const config = join(folder, 'allurerc.mjs');
console.log(`${new Date().toLocaleTimeString()} Building the report. A large one takes several minutes; keep this window open.`);
const latest = join(folder, 'allure-latest'); // Optional: a smaller copy of the results that a project can prepare first.
allure('generate', existsSync(latest) ? latest : join(folder, 'allure-results'), '--output', report, '--clean', ...(existsSync(config) ? ['--config', config] : []));
for (const name of readdirSync(report, { recursive: true }).filter((file) => file.endsWith('index.html'))) {
  const file = join(report, name);
  const page = readFileSync(file, 'utf8').replace(/<script\b[^>]*>(?:(?!<\/script>)[\s\S])*<\/script>/g, (script) => (/googletagmanager|gtag\(/.test(script) ? '' : script));
  if (/googletagmanager|google-analytics/.test(page)) throw new Error(`${file} still contains analytics. Update scripts/allure-report.mjs.`);
  writeFileSync(file, page);
}
console.log(`${new Date().toLocaleTimeString()} The report is ready.`);
if (!args.includes('--no-open')) allure('open', report, '--host', '127.0.0.1');
