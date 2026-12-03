import { Component, computed, inject } from '@angular/core';

import { LanguageCode } from '../../../core/models/language.model';
import { LanguageService } from '../../../core/services/language.service';

const LANGUAGE_NATIVE_NAMES: Readonly<Record<LanguageCode, string>> = {
  en: 'English',
  ar: 'العربية',
};

@Component({
  selector: 'app-language-toggle',
  templateUrl: './language-toggle.html',
  styleUrl: './language-toggle.scss',
})
export class LanguageToggle {
  private readonly languageService = inject(LanguageService);

  protected readonly otherLanguage = this.languageService.otherLanguage;
  protected readonly otherLanguageName = computed(
    () => LANGUAGE_NATIVE_NAMES[this.otherLanguage()],
  );

  protected switchLanguage(): void {
    void this.languageService.switchLanguage();
  }
}
