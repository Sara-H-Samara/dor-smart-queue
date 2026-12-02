import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

import { LanguageCode, TEXT_DIRECTION_BY_LANGUAGE } from '../models/language.model';
import { LanguageChoiceStorage } from './language-choice-storage';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly languageChoiceStorage = inject(LanguageChoiceStorage);
  private readonly chosenLanguage = signal<LanguageCode>(this.languageChoiceStorage.read() ?? 'en');

  readonly activeLanguage = this.chosenLanguage.asReadonly();
  readonly otherLanguage = computed<LanguageCode>(() =>
    this.chosenLanguage() === 'en' ? 'ar' : 'en',
  );

  switchLanguage(): void {
    const nextLanguage = this.otherLanguage();
    this.chosenLanguage.set(nextLanguage);
    this.languageChoiceStorage.save(nextLanguage);
    this.applyLanguage(nextLanguage);
  }

  private applyLanguage(language: LanguageCode): void {
    const htmlElement = this.document.documentElement;
    htmlElement.lang = language;
    htmlElement.dir = TEXT_DIRECTION_BY_LANGUAGE[language];
  }
}
