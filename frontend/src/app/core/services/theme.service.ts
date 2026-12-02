import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

import { ThemeName } from '../models/theme.model';
import { ThemeChoiceStorage } from './theme-choice-storage';

const DEVICE_DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

function themeForDeviceDark(deviceIsDark: boolean): ThemeName {
  return deviceIsDark ? 'dark' : 'light';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly themeChoiceStorage = inject(ThemeChoiceStorage);
  private readonly chosenTheme = signal<ThemeName | null>(this.themeChoiceStorage.read());
  private readonly deviceTheme = signal<ThemeName>('light');

  readonly activeTheme = computed(() => this.chosenTheme() ?? this.deviceTheme());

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

  switchTheme(): void {
    const nextTheme: ThemeName = this.activeTheme() === 'dark' ? 'light' : 'dark';
    this.chosenTheme.set(nextTheme);
    this.themeChoiceStorage.save(nextTheme);
    this.applyTheme(nextTheme);
  }

  private applyTheme(theme: ThemeName): void {
    this.document.documentElement.dataset['theme'] = theme;
  }
}
