import { LanguageCode } from '../models/language.model';
import { ARABIC_NAMES_BY_ENGLISH_NAME } from './catalog-name-dictionary';

const NUMBERED_COUNTER_NAME = /^(?:counter|window) ?(\d+)$/;

export function normalizeCatalogName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function arabicNumberedCounterNameOf(normalizedName: string): string | null {
  const counterNumber = NUMBERED_COUNTER_NAME.exec(normalizedName)?.[1];
  return counterNumber === undefined ? null : `شباك ${counterNumber}`;
}

export function catalogDisplayName(englishName: string, language: LanguageCode): string {
  if (language === 'en') {
    return englishName;
  }
  const normalizedName = normalizeCatalogName(englishName);
  return (
    ARABIC_NAMES_BY_ENGLISH_NAME.get(normalizedName) ??
    arabicNumberedCounterNameOf(normalizedName) ??
    englishName
  );
}
