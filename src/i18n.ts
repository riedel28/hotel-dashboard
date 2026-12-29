import { i18n, type Messages } from '@lingui/core';

// The default locale ships in the main bundle, so a first visit doesn't wait
// for one more request before anything renders; the others load on demand.
import { messages as enMessages } from './locales/en/messages.po';

function activate(locale: string, messages: Messages) {
  i18n.loadAndActivate({ locale, messages });
  document.documentElement.lang = locale;
}

function readStoredLocale(): string {
  try {
    return localStorage.getItem('locale') ?? 'en';
  } catch {
    return 'en';
  }
}

/**
 * Activate the initial locale before React mounts: synchronous for the
 * bundled English catalog, async for German.
 */
export function initLocale(): Promise<void> | undefined {
  const locale = readStoredLocale();
  if (locale !== 'de') {
    activate('en', enMessages);
    return;
  }
  return loadCatalog('de');
}

/**
 * Load messages for requested locale and activate it.
 * Explicit branches avoid an ineffective dynamic import of the statically
 * bundled English catalog.
 */
export async function loadCatalog(locale: string) {
  if (locale !== 'de') {
    activate('en', enMessages);
    return;
  }
  const { messages } = await import('./locales/de/messages.po');
  activate('de', messages);
}
