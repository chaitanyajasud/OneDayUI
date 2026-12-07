import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const languages = ['en', 'mr'];
const localeMaps = {};
const localeFiles = {};

async function collectJsonFiles(directory, baseDirectory = directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectJsonFiles(file, baseDirectory));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      files.push(path.relative(baseDirectory, file));
    }
  }
  return files;
}

for (const language of languages) {
  const directory = path.join(root, 'src', 'locales', language);
  const files = await collectJsonFiles(directory);
  localeFiles[language] = new Set(files);
  const resources = new Map();

  for (const file of files) {
    const entries = JSON.parse(await readFile(path.join(directory, file), 'utf8'));
    for (const [key, value] of Object.entries(entries)) {
      if (resources.has(key)) {
        throw new Error(`Duplicate "${key}" key in ${language} locale files.`);
      }
      if (typeof value !== 'string') {
        throw new Error(`Locale value "${key}" in ${language}/${file} must be a string.`);
      }
      resources.set(key, value);
    }
  }
  localeMaps[language] = resources;
}

const missingFiles = [...localeFiles.en].filter((file) => !localeFiles.mr.has(file));
const extraFiles = [...localeFiles.mr].filter((file) => !localeFiles.en.has(file));
if (missingFiles.length || extraFiles.length) {
  throw new Error(`Locale page files differ. Missing in Marathi: ${missingFiles.join(', ')}; missing in English: ${extraFiles.join(', ')}.`);
}

const missingKeys = [...localeMaps.en.keys()].filter((key) => !localeMaps.mr.has(key));
const extraKeys = [...localeMaps.mr.keys()].filter((key) => !localeMaps.en.has(key));
if (missingKeys.length || extraKeys.length) {
  throw new Error(`Locale keys differ. Missing in Marathi: ${missingKeys.join(', ')}; missing in English: ${extraKeys.join(', ')}.`);
}

async function validateStaticTranslations(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await validateStaticTranslations(file);
    } else if (entry.isFile() && /\.(jsx|js)$/.test(entry.name)) {
      const source = await readFile(file, 'utf8');
      for (const match of source.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) {
        if (!localeMaps.en.has(match[1])) {
          throw new Error(`Missing locale key "${match[1]}" referenced in ${path.relative(root, file)}.`);
        }
      }
    }
  }
}

for (const directory of ['src/pages', 'src/components', 'src/layouts']) {
  await validateStaticTranslations(path.join(root, directory));
}

console.log(`English and Marathi page resources are valid with ${localeMaps.en.size} matching keys.`);
