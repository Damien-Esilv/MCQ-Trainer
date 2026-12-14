import { useCallback, useSyncExternalStore } from 'react';
import { getLocale, setLocale, subscribeLocale, t } from '../../i18n';

export function useI18n() {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);
  const translate = useCallback(
    (key: string, params?: Record<string, string | number>) => t(key, params, locale),
    [locale]
  );

  return {
    locale,
    setLocale,
    t: translate,
  };
}
