import { readFile } from 'node:fs/promises';

const english = JSON.parse(await readFile(new URL('../src/locales/en.json', import.meta.url), 'utf8'));
const marathi = JSON.parse(await readFile(new URL('../src/locales/mr.json', import.meta.url), 'utf8'));
const englishKeys = Object.keys(english);
const missing = englishKeys.filter((key) => !(key in marathi));
const extra = Object.keys(marathi).filter((key) => !(key in english));

if (missing.length || extra.length) {
  console.error({ missing, extra });
  process.exitCode = 1;
} else {
  console.log(`Both locale resources are valid with ${englishKeys.length} matching keys.`);
}
