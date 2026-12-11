'use client';
import { createContext, useContext, useMemo } from 'react';
import { makeT, type Dict, type Locale, type TFn } from '@/lib/i18n/core';

const Ctx = createContext<{ locale: Locale; t: TFn }>({ locale: 'en', t: (k) => k });

export function I18nProvider({ locale, dict, fallback, children }: { locale: Locale; dict: Dict; fallback: Dict; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: makeT(dict, fallback) }), [locale, dict, fallback]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
