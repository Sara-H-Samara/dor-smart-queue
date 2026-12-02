import { TestBed } from '@angular/core/testing';

import { ThemeName } from '../models/theme.model';
import { ThemeChoiceStorage } from './theme-choice-storage';
import { ThemeService } from './theme.service';

class FakeDeviceDarkQuery {
  private readonly changeListeners: ((deviceChange: { matches: boolean }) => void)[] = [];

  constructor(public matches: boolean) {}

  addEventListener(
    eventName: string,
    changeListener: (deviceChange: { matches: boolean }) => void,
  ): void {
    if (eventName === 'change') {
      this.changeListeners.push(changeListener);
    }
  }

  changeDeviceTo(deviceIsDark: boolean): void {
    this.matches = deviceIsDark;
    this.changeListeners.forEach((changeListener) => changeListener({ matches: deviceIsDark }));
  }
}

describe('ThemeService', () => {
  let deviceDarkQuery: FakeDeviceDarkQuery;
  let savedThemes: ThemeName[];

  function createService(
    options: { deviceIsDark?: boolean; savedTheme?: ThemeName | null } = {},
  ): ThemeService {
    deviceDarkQuery = new FakeDeviceDarkQuery(options.deviceIsDark ?? false);
    vi.stubGlobal('matchMedia', (mediaQuery: string) =>
      mediaQuery === '(prefers-color-scheme: dark)' ? deviceDarkQuery : null,
    );
    savedThemes = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ThemeChoiceStorage,
          useValue: {
            read: () => options.savedTheme ?? null,
            save: (theme: ThemeName) => savedThemes.push(theme),
          },
        },
      ],
    });
    return TestBed.inject(ThemeService);
  }

  function themeOnHtmlElement(): string | undefined {
    return document.documentElement.dataset['theme'];
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset['theme'];
  });

  it.each([
    [false, 'light'],
    [true, 'dark'],
  ] as const)(
    'follows the device setting when no theme was saved (device dark: %s)',
    (deviceIsDark, expectedTheme) => {
      const themeService = createService({ deviceIsDark });

      expect(themeService.activeTheme()).toBe(expectedTheme);
    },
  );

  it('leaves the html element without a theme attribute when no theme was saved', () => {
    createService({ deviceIsDark: true });

    expect(themeOnHtmlElement()).toBeUndefined();
  });

  it('uses the saved theme instead of the device setting', () => {
    const themeService = createService({ deviceIsDark: true, savedTheme: 'light' });

    expect(themeService.activeTheme()).toBe('light');
  });

  it('switches from light to dark and saves the choice', () => {
    const themeService = createService({ deviceIsDark: false });

    themeService.switchTheme();

    expect(themeService.activeTheme()).toBe('dark');
    expect(savedThemes).toEqual(['dark']);
  });

  it('switches from dark to light and saves the choice', () => {
    const themeService = createService({ savedTheme: 'dark' });

    themeService.switchTheme();

    expect(themeService.activeTheme()).toBe('light');
    expect(savedThemes).toEqual(['light']);
  });

  it('puts the chosen theme on the html element', () => {
    const themeService = createService({ deviceIsDark: false });

    themeService.switchTheme();
    expect(themeOnHtmlElement()).toBe('dark');

    themeService.switchTheme();
    expect(themeOnHtmlElement()).toBe('light');
  });

  it('follows a device setting change while nothing is saved', () => {
    const themeService = createService({ deviceIsDark: false });

    deviceDarkQuery.changeDeviceTo(true);

    expect(themeService.activeTheme()).toBe('dark');
  });

  it('ignores device setting changes after the user has chosen', () => {
    const themeService = createService({ deviceIsDark: false });
    themeService.switchTheme();

    deviceDarkQuery.changeDeviceTo(false);

    expect(themeService.activeTheme()).toBe('dark');
  });

  it('keeps the chosen theme for this visit when storage is blocked', () => {
    TestBed.overrideProvider(ThemeChoiceStorage, {
      useValue: { read: () => null, save: () => undefined },
    });
    const themeService = createService({ deviceIsDark: false });

    themeService.switchTheme();

    expect(themeService.activeTheme()).toBe('dark');
    expect(themeOnHtmlElement()).toBe('dark');
  });

  it('uses the light theme when the browser cannot report the device setting', () => {
    vi.stubGlobal('matchMedia', undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: ThemeChoiceStorage, useValue: { read: () => null, save: vi.fn() } }],
    });

    expect(TestBed.inject(ThemeService).activeTheme()).toBe('light');
  });
});
