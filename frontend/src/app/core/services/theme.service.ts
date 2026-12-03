import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

import { ThemeChoice, ThemeName } from '../models/theme.model';
import { ThemeChoiceStorage } from './theme-choice-storage';
import { nextThemeChoice } from './theme-choice-order';

const DEVICE_DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

function themeForDeviceDark(deviceIsDark: boolean): ThemeName {
  return deviceIsDark ? 'dark' : 'light';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly themeChoiceStorage = inject(ThemeChoiceStorage);
  private readonly chosenThemeChoice = signal<ThemeChoice>(this.themeChoiceStorage.read());
  private readonly deviceTheme = signal<ThemeName>('light');

  readonly themeChoice = this.chosenThemeChoice.asReadonly();
  readonly activeTheme = computed(() => {
    const themeChoice = this.chosenThemeChoice();
    return themeChoice === 'system' ? this.deviceTheme() : themeChoice;
  });

  constructor() {
    const deviceDarkQuery = this.document.defaultView?.matchMedia?.(DEVICE_DARK_MEDIA_QUERY);
    if (!deviceDarkQuery) {
      return;
    }
    this.deviceTheme.set(themeForDeviceDark(deviceDarkQuery.matches));
    deviceDarkQuery.addEventListener('change', (deviceChange) =>
      this.deviceTheme.set(themeForDeviceDark(deviceChange.matches)),
    );
  }

  cycleThemeChoice(): void {
    const nextChoice = nextThemeChoice(this.chosenThemeChoice());
    this.chosenThemeChoice.set(nextChoice);
    this.themeChoiceStorage.save(nextChoice);
    this.applyThemeChoice(nextChoice);
  }

  private applyThemeChoice(themeChoice: ThemeChoice): void {
    if (themeChoice === 'system') {
      delete this.document.documentElement.dataset['theme'];
    } else {
      this.document.documentElement.dataset['theme'] = themeChoice;
    }
  }
}
