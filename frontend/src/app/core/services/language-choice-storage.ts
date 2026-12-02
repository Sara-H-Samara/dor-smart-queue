import { Injectable } from '@angular/core';

import { LanguageCode } from '../models/language.model';

export const LANGUAGE_CHOICE_STORAGE_KEY = 'dor_language';

@Injectable({ providedIn: 'root' })
export class LanguageChoiceStorage {
  read(): LanguageCode | null {
    let storedText: string | null;
    try {
      storedText = localStorage.getItem(LANGUAGE_CHOICE_STORAGE_KEY);
    } catch {
      return null;
    }
    return storedText === 'en' || storedText === 'ar' ? storedText : null;
  }

  save(language: LanguageCode): void {
    try {
      localStorage.setItem(LANGUAGE_CHOICE_STORAGE_KEY, language);
    } catch {}
  }
}
