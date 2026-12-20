import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import id from './id.json';

export const LANGUAGES = ['id', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

// The key predates the name Papero; changing it would lose the saved choice.
const STORAGE_KEY = 'pdf-scan-like:language';

function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language);
}

function readSavedLanguage(): Language | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isLanguage(saved) ? saved : null;
  } catch {
    // Storage can be blocked (private mode, strict settings); fall back to the default.
    return null;
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    id: { translation: id },
    en: { translation: en },
  },
  // Indonesian is the default per PRD; English is opt-in.
  lng: readSavedLanguage() ?? 'id',
  fallbackLng: 'id',
  initAsync: false,
  interpolation: { escapeValue: false },
});

/** No document in workers or Node-based tests. */
function setDocumentLanguage(language: string): void {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

setDocumentLanguage(i18n.language);

i18n.on('languageChanged', (language) => {
  setDocumentLanguage(language);
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Not persisting the choice is acceptable.
  }
});

export function currentLanguage(): Language {
  return isLanguage(i18n.language) ? i18n.language : 'id';
}

export function setLanguage(language: Language): void {
  void i18n.changeLanguage(language);
}

export { i18n };
