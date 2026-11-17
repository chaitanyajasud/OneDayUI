import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const en = JSON.parse(fs.readFileSync(path.join(root, 'src/locales/en.json'), 'utf8'));
const mr = JSON.parse(fs.readFileSync(path.join(root, 'src/locales/mr.json'), 'utf8'));

const escapeXml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const buildLanguage = (code, entries) =>
  `<language code="${code}">${Object.entries(entries)
    .map(([key, value]) => `<entry key="${escapeXml(key)}">${escapeXml(value)}</entry>`)
    .join('')}</language>`;

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<resources>${buildLanguage('en', en)}${buildLanguage('mr', mr)}</resources>`;
const outputPath = path.join(root, 'public', 'ui-content.xml');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, xml, 'utf8');
console.log(`Generated ${outputPath} with ${Object.keys(en).length + Object.keys(mr).length} entries`);
