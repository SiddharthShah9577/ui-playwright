import { readFileSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';

export function readTestData<T>(fileName: string): T {
  if (extname(fileName).toLowerCase() !== '.json') {
    throw new Error(`Test data file must have a .json extension: ${fileName}`);
  }

  const testDataDirectory = resolve(process.cwd(), 'test-data');
  const filePath = resolve(testDataDirectory, fileName);
  const relativePath = relative(testDataDirectory, filePath);
  if (relativePath === '..' || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
    throw new Error(`Test data file must be inside the test-data directory: ${fileName}`);
  }

  return JSON.parse(readFileSync(filePath, 'utf8')) as T;
}
