import { Router } from 'express';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const router = Router();
const projectRoot = fileURLToPath(new URL('../../../', import.meta.url));
const xmlPath = path.join(projectRoot, 'public', 'ui-content.xml');

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function readDefaultXml() {
  const english = JSON.parse(await readFile(path.join(projectRoot, 'src', 'locales', 'en.json'), 'utf8'));
  const marathi = JSON.parse(await readFile(path.join(projectRoot, 'src', 'locales', 'mr.json'), 'utf8'));

  const buildLanguage = (code, entries) => `
    <language code="${code}">${Object.entries(entries).map(([key, value]) => `<entry key="${escapeXml(key)}">${escapeXml(value)}</entry>`).join('')}</language>`;

  return `<?xml version="1.0" encoding="UTF-8"?>\n<resources>${buildLanguage('en', english)}${buildLanguage('mr', marathi)}</resources>`;
}

async function ensureXmlFile() {
  await mkdir(path.dirname(xmlPath), { recursive: true });
  try {
    await access(xmlPath);
  } catch {
    await writeFile(xmlPath, await readDefaultXml(), 'utf8');
  }
}

router.get('/content', async (_request, response, next) => {
  try {
    await ensureXmlFile();
    const xml = await readFile(xmlPath, 'utf8');
    response.type('application/xml').send(xml);
  } catch (error) {
    next(error);
  }
});

router.post('/content', async (request, response, next) => {
  try {
    const xml = typeof request.body?.xml === 'string'
      ? request.body.xml
      : typeof request.body === 'string'
        ? request.body
        : null;

    if (!xml || !xml.includes('<resources')) {
      return response.status(400).json({
        success: false,
        message: 'A valid XML payload is required.',
        errors: [],
      });
    }

    await mkdir(path.dirname(xmlPath), { recursive: true });
    await writeFile(xmlPath, xml, 'utf8');
    return response.json({
      success: true,
      message: 'UI content saved successfully.',
      data: { path: '/api/content' },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
