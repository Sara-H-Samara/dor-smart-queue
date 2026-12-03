import { Injectable } from '@angular/core';

import { ThemeChoice } from '../models/theme.model';

export const THEME_CHOICE_STORAGE_KEY = 'dor_theme';

@Injectable({ providedIn: 'root' })
export class ThemeChoiceStorage {
  read(): ThemeChoice {
    let storedText: string | null;
    try {
      storedText = localStorage.getItem(THEME_CHOICE_STORAGE_KEY);
    } catch {
      return 'system';
    }
    return storedText === 'light' || storedText === 'dark' ? storedText : 'system';
  }

  save(themeChoice: ThemeChoice): void {
    try {
      if (themeChoice === 'system') {
        localStorage.removeItem(THEME_CHOICE_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_CHOICE_STORAGE_KEY, themeChoice);
      }
    } catch {}
  }
}
