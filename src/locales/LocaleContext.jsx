import { createContext, useContext, useEffect, useState } from 'react';
import english from './en.json';
import marathi from './mr.json';

const resources = { en: english, mr: marathi };
const STORAGE_LANGUAGE_KEY = 'retailshop-language';
const STORAGE_XML_KEY = 'retailshop-ui-content-xml';
const LocaleContext = createContext(null);

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function mergeResources(base, overrides) {
  const merged = { ...base };
  for (const language of Object.keys(resources)) {
    merged[language] = { ...(base[language] ?? {}), ...(overrides[language] ?? {}) };
  }
  return merged;
}

function parseXmlResources(xmlText) {
  const fallback = { ...resources };
  try {
    const parser = new DOMParser();
    const document = parser.parseFromString(xmlText, 'application/xml');
    if (document.querySelector('parsererror')) return fallback;
    const languages = {};
    document.querySelectorAll('language').forEach((languageElement) => {
      const code = languageElement.getAttribute('code');
      if (!code || !resources[code]) return;
      const entries = {};
      languageElement.querySelectorAll('entry').forEach((entryElement) => {
        const key = entryElement.getAttribute('key');
        if (!key) return;
        entries[key] = entryElement.textContent ?? '';
      });
      languages[code] = entries;
    });
    return mergeResources(fallback, languages);
  } catch {
    return fallback;
  }
}

function serializeResources(resourceMap) {
  const languageXml = Object.keys(resources).map((language) => {
    const entries = Object.entries(resourceMap[language] ?? resources[language] ?? {})
      .map(([key, value]) => `<entry key="${escapeXml(key)}">${escapeXml(value)}</entry>`)
      .join('');
    return `<language code="${language}">${entries}</language>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<resources>${languageXml}</resources>`;
}

export function LocaleProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_LANGUAGE_KEY);
      return saved in resources ? saved : 'mr';
    } catch {
      return 'mr';
    }
  });
  const [resourceMap, setResourceMap] = useState(resources);
  const [isEditMode, setIsEditMode] = useState(false);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    let isActive = true;

    async function loadResources() {
      let merged = { ...resources };
      try {
        const response = await fetch('/api/content');
        if (response.ok) {
          const xml = await response.text();
          merged = mergeResources(merged, parseXmlResources(xml));
        }
      } catch {
        // Ignore XML fetch errors and fall back to the built-in JSON locale resources.
      }

      try {
        const savedXml = window.localStorage.getItem(STORAGE_XML_KEY);
        if (savedXml) {
          merged = mergeResources(merged, parseXmlResources(savedXml));
        }
      } catch {
        // Ignore storage failures and keep using the default XML text.
      }

      if (isActive) setResourceMap(merged);
    }

    loadResources();
    return () => { isActive = false; };
  }, []);

  function setLanguage(nextLanguage) {
    if (!(nextLanguage in resources)) return;
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem(STORAGE_LANGUAGE_KEY, nextLanguage);
    } catch {
      // Keep the current selection for this session when storage is unavailable.
    }
  }

  async function saveXmlResource() {
    const xml = serializeResources(resourceMap);

    try {
      const response = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xml }),
      });

      if (!response.ok) {
        throw new Error('Unable to save XML to the server.');
      }
    } catch {
      try {
        window.localStorage.setItem(STORAGE_XML_KEY, xml);
      } catch {
        // Ignore storage failures when the browser blocks local persistence.
      }
    }

    try {
      const blob = new Blob([xml], { type: 'application/xml' });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'ui-content.xml';
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Some browsers block programmatic downloads; the XML is still stored locally.
    }
  }

  useEffect(() => {
    const titleKey = 'RetailShop | Fresh essentials, delivered';
    const title = resourceMap[language]?.[titleKey] ?? resourceMap.en?.[titleKey] ?? resources[language]?.[titleKey] ?? titleKey;
    document.documentElement.lang = language;
    document.title = title;
  }, [language, resourceMap]);

  function t(key, values = {}) {
    const template = resourceMap[language]?.[key] ?? resourceMap.en?.[key] ?? resources[language]?.[key] ?? resources.en?.[key] ?? key;
    return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => values[name] ?? match);
  }

  const entries = Object.keys(resourceMap.en ?? resources.en).sort((left, right) => left.localeCompare(right));
  const filteredEntries = entries.filter((entryKey) => {
    if (!searchText) return true;
    const textValue = resourceMap[language]?.[entryKey] ?? '';
    const query = searchText.trim().toLowerCase();
    return entryKey.toLowerCase().includes(query) || textValue.toLowerCase().includes(query);
  });

  return (
    <LocaleContext.Provider value={{ language, setLanguage, t, isEditMode, setIsEditMode, saveXmlResource }}>
      {children}
      {isEditMode && (
        <aside className="content-editor-panel">
          <div className="content-editor-header">
            <div>
              <span className="eyebrow">{t('Content editor')}</span>
              <h3>{t('Edit labels')}</h3>
            </div>
            <button type="button" className="button button-outline" onClick={() => setIsEditMode(false)}>{t('Close')}</button>
          </div>
          <div className="content-editor-toolbar">
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={t('Search labels')}
            />
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="mr">{t('Marathi')}</option>
              <option value="en">{t('English')}</option>
            </select>
          </div>
          <div className="content-editor-list">
            {filteredEntries.length === 0 && <p className="content-empty">{t('No labels match your search.')}</p>}
            {filteredEntries.map((entryKey) => (
              <label className="content-editor-item" key={entryKey}>
                <span>{entryKey}</span>
                <textarea
                  value={resourceMap[language]?.[entryKey] ?? resourceMap.en?.[entryKey] ?? ''}
                  onChange={(event) => {
                    setResourceMap((current) => ({
                      ...current,
                      [language]: {
                        ...(current[language] ?? {}),
                        [entryKey]: event.target.value,
                      },
                    }));
                  }}
                />
              </label>
            ))}
          </div>
          <div className="content-editor-footer">
            <button type="button" className="button button-outline" onClick={() => setIsEditMode(false)}>{t('Cancel')}</button>
            <button type="button" className="button button-dark" onClick={() => { saveXmlResource(); setIsEditMode(false); }}>{t('Save XML')}</button>
          </div>
        </aside>
      )}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error('useLocale must be used within LocaleProvider.');
  return locale;
}
