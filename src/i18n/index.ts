import fr from './locales/fr.json';
import en from './locales/en.json';

export type Locale = 'fr' | 'en';

const LOCALES: Record<Locale, Record<string, unknown>> = {
  fr,
  en,
};

let currentLocale: Locale = 'fr';
const listeners = new Set<() => void>();

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  if (locale === currentLocale) return;
  currentLocale = locale;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function resolveKey(dict: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let node: unknown = dict;
  for (const part of parts) {
    if (node !== null && typeof node === 'object' && part in node) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof node === 'string' ? node : undefined;
}

export function t(
  key: string,
  params?: Record<string, string | number>,
  locale: Locale = currentLocale
): string {
  const template = resolveKey(LOCALES[locale], key) ?? resolveKey(LOCALES.fr, key) ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, token: string) => {
    if (token in params) {
      return String(params[token]);
    }
    return match;
  });
}
