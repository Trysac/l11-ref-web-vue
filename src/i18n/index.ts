// UI texts come only from the spec catalogs (spec/i18n/{en,es}.json), shared by L09–L11 and by
// @aforo/e2e. Keys are dotted paths (`nav.agenda`); placeholders use {name}. vue-i18n runs with a
// tiny message compiler that only substitutes {name}: no runtime code generation (strict CSP) and
// no special meaning for `@`, `|` or `{` in copy.
import { computed, type ComputedRef } from 'vue';
import { createI18n, useI18n, type MessageCompiler } from 'vue-i18n';
import en from '../../spec/i18n/en.json';
import es from '../../spec/i18n/es.json';
import { prefs } from '../lib/prefs';

export type Locale = 'en' | 'es';
export const CATALOGS: Record<Locale, unknown> = { en, es };
export type Vars = Record<string, string | number>;

export function lookup(locale: Locale, key: string): string | undefined {
  const value = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], CATALOGS[locale]);
  return typeof value === 'string' ? value : undefined;
}

const fill = (template: string, vars: Vars) =>
  template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));

export function translate(locale: Locale, key: string, vars: Vars = {}): string {
  return fill(lookup(locale, key) ?? lookup('en', key) ?? key, vars);
}

export function initialLocale(): Locale {
  const saved = prefs.get('lang');
  if (saved === 'en' || saved === 'es') return saved;
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

const compile: MessageCompiler = (message) => {
  const text = typeof message === 'string' ? message : '';
  return (ctx: { values?: unknown }) => fill(text, (ctx.values ?? {}) as Vars);
};

export function makeI18n(locale: Locale = initialLocale()) {
  document.documentElement.lang = locale;
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: 'en',
    messages: { en, es } as never,
    messageCompiler: compile,
    missingWarn: false,
    fallbackWarn: false,
  });
}

export interface I18nApi {
  locale: ComputedRef<Locale>;
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Vars) => string;
  formatDateTime: (iso: string, timeZone?: string) => string;
}

/** The app-wide translator for components (global composer). */
export function useLocale(): I18nApi {
  const composer = useI18n({ useScope: 'global' });
  const locale = computed(() => composer.locale.value as Locale);
  return {
    locale,
    setLocale: (l) => {
      prefs.set('lang', l);
      composer.locale.value = l;
      document.documentElement.lang = l;
    },
    t: (key, vars) => (composer.te(key) || composer.te(key, 'en') ? composer.t(key, vars ?? {}) : key),
    formatDateTime: (iso, timeZone) =>
      new Intl.DateTimeFormat(locale.value === 'es' ? 'es-PE' : 'en-CA', {
        dateStyle: 'medium',
        timeStyle: 'short',
        ...(timeZone ? { timeZone } : {}),
      }).format(new Date(iso)),
  };
}
