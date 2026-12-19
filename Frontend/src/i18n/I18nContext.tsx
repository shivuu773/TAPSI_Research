import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { en, type I18nKey } from './en';
import { hi } from './hi';
import {
  I18nContext,
  type I18nContextValue,
  type Lang,
} from './i18nContextObject';

const dictionaries: Record<Lang, Record<I18nKey, string>> = { en, hi };

function detectInitialLang(): Lang {
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language.toLowerCase().startsWith('hi') ? 'hi' : 'en';
  }
  return 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(detectInitialLang);

  const t = useCallback(
    (key: I18nKey, vars?: Record<string, string | number>): string => {
      let text = dictionaries[lang][key] ?? en[key];
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t }),
    [lang, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}