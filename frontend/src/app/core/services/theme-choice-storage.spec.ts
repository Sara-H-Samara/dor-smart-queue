import { readFileSync } from 'node:fs';

import { TestBed } from '@angular/core/testing';

import { stubMemoryLocalStorage } from '../../testing/fake-push-browser';
import { THEME_CHOICE_STORAGE_KEY, ThemeChoiceStorage } from './theme-choice-storage';

function stubBlockedLocalStorage(): void {
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
}

describe('ThemeChoiceStorage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns null when nothing was saved', () => {
    stubMemoryLocalStorage();

    expect(TestBed.inject(ThemeChoiceStorage).read()).toBeNull();
  });

  it.each(['light', 'dark'] as const)('returns the theme that was saved: %s', (theme) => {
    stubMemoryLocalStorage();
    const themeChoiceStorage = TestBed.inject(ThemeChoiceStorage);

    themeChoiceStorage.save(theme);

    expect(themeChoiceStorage.read()).toBe(theme);
  });

  it.each(['', 'Dark', 'blue', 'system'])(
    'returns null when the saved value is not a known theme: %j',
    (storedValue) => {
      stubMemoryLocalStorage().set(THEME_CHOICE_STORAGE_KEY, storedValue);

      expect(TestBed.inject(ThemeChoiceStorage).read()).toBeNull();
    },
  );

  it('returns null when the browser blocks storage', () => {
    stubBlockedLocalStorage();

    expect(TestBed.inject(ThemeChoiceStorage).read()).toBeNull();
  });

  it('does not throw when saving while the browser blocks storage', () => {
    stubBlockedLocalStorage();

    expect(() => TestBed.inject(ThemeChoiceStorage).save('dark')).not.toThrow();
  });

  it('uses the same storage key as the start-up script in index.html', () => {
    const indexPageSource = readFileSync('src/index.html', 'utf8');

    expect(indexPageSource).toContain(`localStorage.getItem('${THEME_CHOICE_STORAGE_KEY}')`);
  });
});
