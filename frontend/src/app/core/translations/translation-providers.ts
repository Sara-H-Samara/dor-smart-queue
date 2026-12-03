import { EnvironmentProviders, inject, isDevMode, provideAppInitializer } from '@angular/core';
import { provideTransloco } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';

import { LanguageService } from '../services/language.service';
import { TranslationFileLoader } from './translation-file-loader';

export function provideTranslations(): EnvironmentProviders[] {
  return [
    ...provideTransloco({
      config: {
        availableLangs: ['en', 'ar'],
        defaultLang: 'en',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslationFileLoader,
    }),
    provideTranslocoMessageformat(),
    provideAppInitializer(() => inject(LanguageService).loadActiveLanguage()),
  ];
}
