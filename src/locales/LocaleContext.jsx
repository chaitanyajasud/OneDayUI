import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { apiRequest } from '../services/apiClient.js';

const storeId = import.meta.env.VITE_STORE_ID || '10';
if (storeId !== '10' && storeId !== '11') {
  throw new Error(`Unsupported store ID "${storeId}".`);
}

const localeFiles = import.meta.glob('../{10_locales,11_locales}/{en,mr}/**/*.json', { eager: true, import: 'default' });
const languages = ['en', 'mr'];
const resources = Object.fromEntries(languages.map((language) => {
  const prefix = `../${storeId}_locales/${language}/`;
  const entries = Object.entries(localeFiles)
    .filter(([file]) => file.startsWith(prefix))
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([file, resource]) => [file.slice(prefix.length, -'.json'.length), resource]);
  if (entries.length === 0) throw new Error(`No locale resources found for "${language}".`);
  return [language, Object.fromEntries(entries)];
}));
const STORAGE_LANGUAGE_KEY = 'retailshop-language';
const LocaleContext = createContext(null);

function pageScopeForPath(pathname) {
  const routePath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (routePath === '/login') return 'auth/login';
  if (routePath === '/register') return 'auth/register';
  if (routePath.startsWith('/admin')) {
    if (/^\/admin\/dashboard$/.test(routePath) || routePath === '/admin') return 'admin/dashboard';
    if (/^\/admin\/payments$/.test(routePath)) return 'admin/payments';
    if (/^\/admin\/orders$/.test(routePath)) return 'admin/orders';
    if (/^\/admin\/orders\/new$/.test(routePath)) return 'admin/order-create';
    if (/^\/admin\/orders\/[^/]+$/.test(routePath)) return 'customer/order-details';
    if (/^\/admin\/transactions$/.test(routePath)) return 'admin/transactions';
    if (/^\/admin\/categories$/.test(routePath)) return 'admin/categories';
    if (/^\/admin\/categories\/(?:new|[^/]+\/edit)$/.test(routePath)) return 'admin/category-editor';
    if (/^\/admin\/products\/new$/.test(routePath) || /^\/admin\/products\/[^/]+\/edit$/.test(routePath)) return 'admin/product-form';
    if (/^\/admin\/products\/[^/]+\/images$/.test(routePath)) return 'admin/product-images';
    if (/^\/admin\/products$/.test(routePath)) return 'admin/products';
    if (/^\/admin\/users$/.test(routePath)) return 'admin/user-search';
    if (/^\/admin\/users\/new$/.test(routePath)) return 'admin/user-registration';
    if (/^\/admin\/users\/[^/]+$/.test(routePath)) return 'admin/user-details';
    if (/^\/admin\/settings$/.test(routePath)) return 'admin/settings';
  }
  if (routePath === '/') return 'customer/home';
  if (routePath === '/shop') return 'customer/shop';
  if (routePath === '/categories') return 'customer/categories';
  if (routePath === '/cart') return 'customer/cart';
  if (routePath === '/checkout') return 'customer/checkout';
  if (routePath === '/orders') return 'customer/orders';
  if (/^\/orders\/[^/]+$/.test(routePath)) return 'customer/order-details';
  if (routePath === '/transactions') return 'customer/transactions';
  if (routePath === '/account') return 'customer/account';
  return 'common';
}

function bundledTranslation(language, scope, key) {
  return resources[language]?.[scope]?.[key]
    ?? resources[language]?.common?.[key]
    ?? resources.en?.[scope]?.[key]
    ?? resources.en?.common?.[key];
}

function flattenedResources(language) {
  return Object.assign({}, ...Object.values(resources[language] ?? {}));
}

function localeScopeForKey(language, key, preferredScope) {
  const languageResources = resources[language] ?? {};
  if (Object.hasOwn(languageResources[preferredScope] ?? {}, key)) return preferredScope;
  if (Object.hasOwn(languageResources.common ?? {}, key)) return 'common';
  const scope = Object.keys(languageResources).find((candidate) =>
    Object.hasOwn(languageResources[candidate] ?? {}, key));
  if (!scope) throw new Error(`Could not find locale resource for "${key}".`);
  return scope;
}

export function LocaleProvider({ children }) {
  const { pathname } = useLocation();
  const pageScope = pageScopeForPath(pathname);
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_LANGUAGE_KEY);
      return languages.includes(saved) ? saved : 'mr';
    } catch (error) {
      console.warn('Could not read the saved language preference.', error);
      return 'mr';
    }
  });
  const [pendingEdits, setPendingEdits] = useState({});
  const [isEditMode, setIsEditMode] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [editorError, setEditorError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.removeItem('retailshop-ui-content-xml');
    } catch (error) {
      console.warn('Could not remove the retired XML locale cache.', error);
    }
  }, []);

  function setLanguage(nextLanguage) {
    if (!languages.includes(nextLanguage)) return;
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem(STORAGE_LANGUAGE_KEY, nextLanguage);
    } catch (error) {
      console.warn('Could not persist the selected language.', error);
    }
  }

  useEffect(() => {
    const titleKey = 'RetailShop | Fresh essentials, delivered';
    const title = getTranslation(language, titleKey);
    document.documentElement.lang = language;
    document.title = title;
  }, [language, pageScope, pendingEdits]);

  function getTranslation(languageCode, key) {
    return pendingEdits[languageCode]?.[key] ?? bundledTranslation(languageCode, pageScope, key) ?? key;
  }

  function t(key, values = {}) {
    const template = getTranslation(language, key);
    return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => values[name] ?? match);
  }

  const entries = Object.keys(flattenedResources('en')).sort((left, right) => left.localeCompare(right));
  const filteredEntries = entries.filter((entryKey) => {
    if (!searchText) return true;
    const textValue = String(getTranslation(language, entryKey));
    const query = searchText.trim().toLowerCase();
    return entryKey.toLowerCase().includes(query) || textValue.toLowerCase().includes(query);
  });

  async function saveFromEditor() {
    setEditorError(null);
    setIsSaving(true);
    try {
      const edits = Object.entries(pendingEdits).flatMap(([languageCode, values]) =>
        Object.entries(values).map(([key, value]) => ({
          language: languageCode,
          scope: localeScopeForKey(languageCode, key, pageScope),
          key,
          value,
        })));
      if (edits.length === 0) {
        setIsEditMode(false);
        return;
      }

      for (let index = 0; index < edits.length; index += 100) {
        await apiRequest('/locales', {
          method: 'PUT',
          body: { storeId, edits: edits.slice(index, index + 100) },
        });
      }
      setIsEditMode(false);
      setPendingEdits({});
      window.location.reload();
    } catch (error) {
      setEditorError(error);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <LocaleContext.Provider value={{ language, setLanguage, t, isEditMode, setIsEditMode }}>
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
          {editorError && <p className="form-error" role="alert">{editorError.message}</p>}
          <div className="content-editor-list">
            {filteredEntries.length === 0 && <p className="content-empty">{t('No labels match your search.')}</p>}
            {filteredEntries.map((entryKey) => (
              <label className="content-editor-item" key={entryKey}>
                <span>{entryKey}</span>
                <textarea
                  value={getTranslation(language, entryKey)}
                  maxLength={2000}
                  onChange={(event) => {
                    setPendingEdits((current) => ({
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
            <button
              type="button"
              className="button button-dark"
              onClick={saveFromEditor}
              disabled={isSaving || !Object.values(pendingEdits).some((edits) => Object.keys(edits).length > 0)}
            >
              {t('Save locale changes')}
            </button>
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
