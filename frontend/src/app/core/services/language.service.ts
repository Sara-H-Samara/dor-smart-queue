import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { LanguageCode, TEXT_DIRECTION_BY_LANGUAGE } from '../models/language.model';
import { TranslationFileLoader } from '../translations/translation-file-loader';
import { LanguageChoiceStorage } from './language-choice-storage';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly languageChoiceStorage = inject(LanguageChoiceStorage);
  private readonly translationFileLoader = inject(TranslationFileLoader);
  private readonly translocoService = inject(TranslocoService);
  private readonly chosenLanguage = signal<LanguageCode>(this.languageChoiceStorage.read() ?? 'en');

  readonly activeLanguage = this.chosenLanguage.asReadonly();
  readonly otherLanguage = computed<LanguageCode>(() =>
    this.chosenLanguage() === 'en' ? 'ar' : 'en',
  );

  async loadActiveLanguage(): Promise<void> {
    if (await this.loadTranslation(this.chosenLanguage())) {
      this.translocoService.setActiveLang(this.chosenLanguage());
      return;
    }
    this.chosenLanguage.set('en');
    this.applyLanguage('en');
    await this.loadTranslation('en');
    this.translocoService.setActiveLang('en');
  }

  async switchLanguage(): Promise<void> {
    await this.chooseLanguage(this.otherLanguage());
  }

  async chooseLanguage(language: LanguageCode): Promise<void> {
    if (language === this.chosenLanguage()) {
      return;
    }
    if (!(await this.loadTranslation(language))) {
      return;
    }
    this.translocoService.setActiveLang(language);
    this.chosenLanguage.set(language);
    this.languageChoiceStorage.save(language);
    this.applyLanguage(language);
  }

  private async loadTranslation(language: LanguageCode): Promise<boolean> {
    try {
      const translation = await this.translationFileLoader.getTranslation(language);
      this.translocoService.setTranslation(translation, language, { emitChange: false });
      return true;
    } catch {
      return false;
    }
  }

  private applyLanguage(language: LanguageCode): void {
    const htmlElement = this.document.documentElement;
    htmlElement.lang = language;
    htmlElement.dir = TEXT_DIRECTION_BY_LANGUAGE[language];
  }
}
