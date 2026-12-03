import { TestBed } from '@angular/core/testing';

import { ThemeChoice } from '../models/theme.model';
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
  let savedThemeChoices: ThemeChoice[];

  function createService(
    options: { deviceIsDark?: boolean; savedThemeChoice?: ThemeChoice } = {},
  ): ThemeService {
    deviceDarkQuery = new FakeDeviceDarkQuery(options.deviceIsDark ?? false);
    vi.stubGlobal('matchMedia', (mediaQuery: string) =>
      mediaQuery === '(prefers-color-scheme: dark)' ? deviceDarkQuery : null,
    );
    savedThemeChoices = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ThemeChoiceStorage,
          useValue: {
            read: () => options.savedThemeChoice ?? 'system',
            save: (themeChoice: ThemeChoice) => savedThemeChoices.push(themeChoice),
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

  it('starts on device when nothing was saved', () => {
    const themeService = createService();

    expect(themeService.themeChoice()).toBe('system');
  });

  it('starts on the saved choice instead of the device setting', () => {
    const themeService = createService({ deviceIsDark: true, savedThemeChoice: 'light' });

    expect(themeService.themeChoice()).toBe('light');
    expect(themeService.activeTheme()).toBe('light');
  });

  it('cycles from light to dark to device and back to light', () => {
    const themeService = createService({ savedThemeChoice: 'light' });
    const visitedChoices: ThemeChoice[] = [];

    for (let step = 0; step < 3; step++) {
      themeService.cycleThemeChoice();
      visitedChoices.push(themeService.themeChoice());
    }

    expect(visitedChoices).toEqual(['dark', 'system', 'light']);
  });

  it('saves every choice while cycling', () => {
    const themeService = createService({ savedThemeChoice: 'light' });

    themeService.cycleThemeChoice();
    themeService.cycleThemeChoice();
    themeService.cycleThemeChoice();

    expect(savedThemeChoices).toEqual(['dark', 'system', 'light']);
  });

  it.each([
    ['system', 'light'],
    ['light', 'dark'],
  ] as const)(
    'puts the next theme on the html element when cycling from %s',
    (startChoice, expectedTheme) => {
      const themeService = createService({ savedThemeChoice: startChoice });

      themeService.cycleThemeChoice();

      expect(themeOnHtmlElement()).toBe(expectedTheme);
    },
  );

  it('removes the theme attribute from the html element when device is chosen', () => {
    const themeService = createService({ savedThemeChoice: 'dark' });
    document.documentElement.dataset['theme'] = 'dark';

    themeService.cycleThemeChoice();

    expect(themeService.themeChoice()).toBe('system');
    expect(themeOnHtmlElement()).toBeUndefined();
  });

  it('ignores device setting changes while light is chosen', () => {
    const themeService = createService({ deviceIsDark: false, savedThemeChoice: 'light' });

    deviceDarkQuery.changeDeviceTo(true);

    expect(themeService.activeTheme()).toBe('light');
  });

  it('follows the device setting again after cycling back to device', () => {
    const themeService = createService({ deviceIsDark: false, savedThemeChoice: 'dark' });
    themeService.cycleThemeChoice();

    deviceDarkQuery.changeDeviceTo(true);

    expect(themeService.activeTheme()).toBe('dark');
  });

  it('follows a device setting change while nothing is saved', () => {
    const themeService = createService({ deviceIsDark: false });

    deviceDarkQuery.changeDeviceTo(true);

    expect(themeService.activeTheme()).toBe('dark');
  });

  it('ignores device setting changes while dark is chosen', () => {
    const themeService = createService({ deviceIsDark: true, savedThemeChoice: 'dark' });

    deviceDarkQuery.changeDeviceTo(false);

    expect(themeService.activeTheme()).toBe('dark');
  });

  it('keeps the chosen theme for this visit when storage is blocked', () => {
    TestBed.overrideProvider(ThemeChoiceStorage, {
      useValue: { read: () => 'system', save: () => undefined },
    });
    const themeService = createService({ deviceIsDark: false });

    themeService.cycleThemeChoice();

    expect(themeService.activeTheme()).toBe('light');
    expect(themeOnHtmlElement()).toBe('light');
  });

  it('uses the light theme when the browser cannot report the device setting', () => {
    vi.stubGlobal('matchMedia', undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: ThemeChoiceStorage, useValue: { read: () => 'system', save: vi.fn() } },
      ],
    });

    expect(TestBed.inject(ThemeService).activeTheme()).toBe('light');
  });
});
