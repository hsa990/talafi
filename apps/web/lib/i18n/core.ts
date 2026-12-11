/** Minimal i18n (no runtime network, no library): nested JSON dictionaries, {param} interpolation. */
export type Locale = 'en' | 'ar';
export const LOCALES: Locale[] = ['en', 'ar'];
export const LOCALE_COOKIE = 'talafi_locale';
export type Dict = { [k: string]: string | Dict };
export type TFn = (key: string, params?: Record<string, string | number>) => string;

export function lookup(dict: Dict, key: string): string | undefined {
  let cur: string | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = cur[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function makeT(dict: Dict, fallback?: Dict): TFn {
  return (key, params) => {
    const raw = lookup(dict, key) ?? (fallback ? lookup(fallback, key) : undefined) ?? key;
    if (!params) return raw;
    return raw.replace(/\{(\w+)\}/g, (_, p: string) => (params[p] !== undefined ? String(params[p]) : `{${p}}`));
  };
}

/** Intl locale tags: Latin digits for data in both languages (operational readability, matches source exports). */
export const intlTag = (l: Locale) => (l === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB');
export const dirOf = (l: Locale) => (l === 'ar' ? 'rtl' : 'ltr');
