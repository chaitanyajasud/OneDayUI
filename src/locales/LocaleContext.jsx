import { createContext, useContext, useEffect, useState } from 'react';
import english from './en.json';
import marathi from './mr.json';

const resources = { en: english, mr: marathi };
const LocaleContext = createContext(null);

export function LocaleProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = window.localStorage.getItem('retailshop-language');
      return saved in resources ? saved : 'mr';
    } catch {
      return 'mr';
    }
  });

  function setLanguage(nextLanguage) {
    if (!(nextLanguage in resources)) return;
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem('retailshop-language', nextLanguage);
    } catch {
      // Keep the current selection for this session when storage is unavailable.
    }
  }

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = resources[language]['RetailShop | Fresh essentials, delivered'];
  }, [language]);

  function t(key, values = {}) {
    const template = resources[language][key] ?? resources.en[key] ?? key;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => values[name] ?? match);
  }

  return <LocaleContext.Provider value={{ language, setLanguage, t }}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error('useLocale must be used within LocaleProvider.');
  return locale;
}
