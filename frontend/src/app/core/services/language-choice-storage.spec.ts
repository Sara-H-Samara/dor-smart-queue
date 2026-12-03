import { readFileSync } from 'node:fs';

import { TestBed } from '@angular/core/testing';

import { stubMemoryLocalStorage } from '../../testing/fake-push-browser';
import { LANGUAGE_CHOICE_STORAGE_KEY, LanguageChoiceStorage } from './language-choice-storage';

function stubBlockedLocalStorage(): void {
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
}

describe('LanguageChoiceStorage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns null when nothing was saved', () => {
    stubMemoryLocalStorage();

    expect(TestBed.inject(LanguageChoiceStorage).read()).toBeNull();
  });

  it.each(['en', 'ar'] as const)('returns the saved language: %s', (language) => {
    stubMemoryLocalStorage();
    const languageChoiceStorage = TestBed.inject(LanguageChoiceStorage);

    languageChoiceStorage.save(language);

    expect(languageChoiceStorage.read()).toBe(language);
  });

  it.each(['', 'AR', 'arabic', 'fr'])(
    'returns null for an unknown saved value: %j',
    (storedValue) => {
      stubMemoryLocalStorage().set(LANGUAGE_CHOICE_STORAGE_KEY, storedValue);

      expect(TestBed.inject(LanguageChoiceStorage).read()).toBeNull();
    },
  );

  it('returns null when the browser blocks storage', () => {
    stubBlockedLocalStorage();

    expect(TestBed.inject(LanguageChoiceStorage).read()).toBeNull();
  });

  it('does not throw when saving while the browser blocks storage', () => {
    stubBlockedLocalStorage();

    expect(() => TestBed.inject(LanguageChoiceStorage).save('ar')).not.toThrow();
  });

  it('uses the same storage key as the start-up script in index.html', () => {
    const indexPageSource = readFileSync('src/index.html', 'utf8');

    expect(indexPageSource).toContain(`localStorage.getItem('${LANGUAGE_CHOICE_STORAGE_KEY}')`);
  });
});
