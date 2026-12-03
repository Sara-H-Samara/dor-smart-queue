export type LanguageCode = 'en' | 'ar';

export type TextDirection = 'ltr' | 'rtl';

export const TEXT_DIRECTION_BY_LANGUAGE: Readonly<Record<LanguageCode, TextDirection>> = {
  en: 'ltr',
  ar: 'rtl',
};

export function isLanguageCode(text: string | null): text is LanguageCode {
  return text === 'en' || text === 'ar';
}
