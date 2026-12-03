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

  it('returns device when nothing was saved', () => {
    stubMemoryLocalStorage();

    expect(TestBed.inject(ThemeChoiceStorage).read()).toBe('system');
  });

  it.each(['light', 'dark'] as const)('returns the choice that was saved: %s', (themeChoice) => {
    stubMemoryLocalStorage();
    const themeChoiceStorage = TestBed.inject(ThemeChoiceStorage);

    themeChoiceStorage.save(themeChoice);

    expect(themeChoiceStorage.read()).toBe(themeChoice);
  });

  it.each(['', 'Dark', 'blue', 'system'])(
    'returns device when the saved value is not a known choice: %j',
    (storedValue) => {
      stubMemoryLocalStorage().set(THEME_CHOICE_STORAGE_KEY, storedValue);

      expect(TestBed.inject(ThemeChoiceStorage).read()).toBe('system');
    },
  );

  it('returns device when the browser blocks storage', () => {
    stubBlockedLocalStorage();

    expect(TestBed.inject(ThemeChoiceStorage).read()).toBe('system');
  });

  it('removes the saved key when device is saved', () => {
    const storedValues = stubMemoryLocalStorage();
    const themeChoiceStorage = TestBed.inject(ThemeChoiceStorage);
    themeChoiceStorage.save('dark');

    themeChoiceStorage.save('system');

    expect(storedValues.has(THEME_CHOICE_STORAGE_KEY)).toBe(false);
  });

  it('returns device after dark was saved and then device was saved', () => {
    stubMemoryLocalStorage();
    const themeChoiceStorage = TestBed.inject(ThemeChoiceStorage);
    themeChoiceStorage.save('dark');

    themeChoiceStorage.save('system');

    expect(themeChoiceStorage.read()).toBe('system');
  });

  it.each(['dark', 'system'] as const)(
    'does not throw when saving %s while the browser blocks storage',
    (themeChoice) => {
      stubBlockedLocalStorage();

      expect(() => TestBed.inject(ThemeChoiceStorage).save(themeChoice)).not.toThrow();
    },
  );

  it('uses the same storage key as the start-up script in index.html', () => {
    const indexPageSource = readFileSync('src/index.html', 'utf8');

    expect(indexPageSource).toContain(`localStorage.getItem('${THEME_CHOICE_STORAGE_KEY}')`);
  });
});
