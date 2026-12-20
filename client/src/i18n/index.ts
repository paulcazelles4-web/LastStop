import { en, type StringKey } from './en';

const tables: Record<string, Partial<Record<StringKey, string>>> = { en };
let current = 'en';

export function setLocale(code: string): void {
  if (tables[code]) current = code;
}

export function registerLocale(code: string, table: Partial<Record<StringKey, string>>): void {
  tables[code] = table;
}

export function t(key: StringKey, params?: Record<string, string | number>): string {
  const raw = tables[current]?.[key] ?? en[key];
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}
