import { i18n } from '@lingui/core';

// The default locale ships in the main bundle, so a first visit doesn't wait
// for one more request before anything renders; the others load on demand.
import { messages as enMessages } from './locales/en/messages.po';

/**
 * Synchronously activate the bundled default locale. Returns true if the
 * requested locale was activated synchronously and no async load is needed.
 */
export function activateLocaleSync(locale: string): boolean {
  if (locale !== 'en') return false;
  i18n.loadAndActivate({ locale: 'en', messages: enMessages });
  document.documentElement.lang = 'en';
  return true;
}

/**
 * Load messages for requested locale and activate it.
 * Explicit branches avoid an ineffective dynamic import of the statically
 * bundled English catalog.
 */
export async function loadCatalog(locale: string) {
  if (activateLocaleSync(locale)) return;

  const messages =
    locale === 'de'
      ? (await import('./locales/de/messages.po')).messages
      : enMessages;
  const resolvedLocale = locale === 'de' ? 'de' : 'en';
  i18n.loadAndActivate({ locale: resolvedLocale, messages });
  document.documentElement.lang = resolvedLocale;
}
