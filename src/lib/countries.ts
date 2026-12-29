import { COUNTRY_CODES, isValidCountryCode } from 'shared/countries';

export interface Country {
  code: string;
  name: string;
}

const displayNamesCache = new Map<string, Intl.DisplayNames>();
const countriesCache = new Map<string, Country[]>();

function getDisplayNames(locale: string): Intl.DisplayNames {
  let formatter = displayNamesCache.get(locale);
  if (!formatter) {
    formatter = new Intl.DisplayNames([locale], { type: 'region' });
    displayNamesCache.set(locale, formatter);
  }
  return formatter;
}

export function getCountryName(code: string, locale: string): string {
  const upper = code.toUpperCase();
  if (!isValidCountryCode(upper)) return code;
  try {
    return getDisplayNames(locale).of(upper) ?? code;
  } catch {
    return code;
  }
}

export function getCountries(locale: string): Country[] {
  let list = countriesCache.get(locale);
  if (!list) {
    const formatter = getDisplayNames(locale);
    list = COUNTRY_CODES.map((code) => ({
      code,
      name: formatter.of(code) ?? code
    })).sort((a, b) => a.name.localeCompare(b.name, locale));
    countriesCache.set(locale, list);
  }
  return list;
}

export function getCountriesByCode(codes: string[], locale: string): Country[] {
  return codes
    .map((code) => ({ code, name: getCountryName(code, locale) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}
