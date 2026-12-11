import 'server-only';
import { cookies } from 'next/headers';
import en from '@/messages/en.json';
import ar from '@/messages/ar.json';
import { LOCALE_COOKIE, makeT, type Dict, type Locale } from './core';

export const DICTS: Record<Locale, Dict> = { en: en as Dict, ar: ar as Dict };

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return v === 'ar' ? 'ar' : 'en';
}
export async function getI18n() {
  const locale = await getLocale();
  return { locale, dict: DICTS[locale], t: makeT(DICTS[locale], DICTS.en) };
}
