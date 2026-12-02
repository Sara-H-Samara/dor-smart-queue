import { Injectable } from '@angular/core';

import { ThemeName } from '../models/theme.model';

export const THEME_CHOICE_STORAGE_KEY = 'dor_theme';

@Injectable({ providedIn: 'root' })
export class ThemeChoiceStorage {
  read(): ThemeName | null {
    let storedText: string | null;
    try {
      storedText = localStorage.getItem(THEME_CHOICE_STORAGE_KEY);
    } catch {
      return null;
    }
    return storedText === 'light' || storedText === 'dark' ? storedText : null;
  }

  save(theme: ThemeName): void {
    try {
      localStorage.setItem(THEME_CHOICE_STORAGE_KEY, theme);
    } catch {}
  }
}
