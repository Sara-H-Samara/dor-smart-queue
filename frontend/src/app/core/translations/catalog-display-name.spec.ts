import { catalogDisplayName, normalizeCatalogName } from './catalog-display-name';
import { ARABIC_NAMES_BY_ENGLISH_NAME } from './catalog-name-dictionary';

describe('catalogDisplayName', () => {
  it('returns the Arabic name for a known service when the language is Arabic', () => {
    expect(catalogDisplayName('Registration', 'ar')).toBe('التسجيل');
  });

  it('returns the same name for a known service when the language is English', () => {
    expect(catalogDisplayName('Registration', 'en')).toBe('Registration');
  });

  it('returns the same name for an unknown name when the language is Arabic', () => {
    expect(catalogDisplayName('Library loans', 'ar')).toBe('Library loans');
  });

  it('ignores letter case and outer spaces when it looks up a name', () => {
    expect(catalogDisplayName('  COURSE registration ', 'ar')).toBe('تسجيل المقررات');
  });

  it('treats several spaces inside a name as one space', () => {
    expect(catalogDisplayName('Course   registration', 'ar')).toBe('تسجيل المقررات');
  });

  it('returns the Arabic counter name for a counter with a number', () => {
    expect(catalogDisplayName('Counter 2', 'ar')).toBe('شباك 2');
  });

  it('returns the Arabic counter name for a window with a number', () => {
    expect(catalogDisplayName('Window 12', 'ar')).toBe('شباك 12');
  });

  it('accepts a counter name without a space or with other letter case', () => {
    expect(catalogDisplayName('counter3', 'ar')).toBe('شباك 3');
    expect(catalogDisplayName('  WINDOW   4 ', 'ar')).toBe('شباك 4');
  });

  it('keeps the original spelling when a counter name has no number', () => {
    expect(catalogDisplayName('Counter', 'ar')).toBe('Counter');
  });

  it('keeps the original spelling when a counter name has more text after the number', () => {
    expect(catalogDisplayName('Counter 2 VIP', 'ar')).toBe('Counter 2 VIP');
  });

  it('keeps the original spelling when a counter number uses Arabic-Indic digits', () => {
    expect(catalogDisplayName('Counter ٢', 'ar')).toBe('Counter ٢');
  });

  it('keeps the original spelling for names that match object property names', () => {
    expect(catalogDisplayName('constructor', 'ar')).toBe('constructor');
    expect(catalogDisplayName('__proto__', 'ar')).toBe('__proto__');
  });

  it('returns the counter name unchanged when the language is English', () => {
    expect(catalogDisplayName('Counter 2', 'en')).toBe('Counter 2');
  });
});

describe('ARABIC_NAMES_BY_ENGLISH_NAME', () => {
  it('has only keys that are already trimmed, lower case and single spaced', () => {
    for (const englishName of ARABIC_NAMES_BY_ENGLISH_NAME.keys()) {
      expect(normalizeCatalogName(englishName)).toBe(englishName);
    }
  });

  it('has a non-empty Arabic name for every key', () => {
    for (const arabicName of ARABIC_NAMES_BY_ENGLISH_NAME.values()) {
      expect(arabicName.trim()).not.toBe('');
    }
  });
});
