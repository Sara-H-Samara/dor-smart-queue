import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

import { LanguageCode, isLanguageCode } from '../models/language.model';

export const TRANSLATION_FILES: Readonly<Record<LanguageCode, () => Promise<Translation>>> = {
  en: () => import('./en.json').then((translationFile) => translationFile.default),
  ar: () => import('./ar.json').then((translationFile) => translationFile.default),
};

@Injectable({ providedIn: 'root' })
export class TranslationFileLoader implements TranslocoLoader {
  getTranslation(language: string): Promise<Translation> {
    if (!isLanguageCode(language)) {
      return Promise.reject(new Error(`There is no translation file for "${language}".`));
    }
    return TRANSLATION_FILES[language]();
  }
}
