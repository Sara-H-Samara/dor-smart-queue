import {
  EnvironmentProviders,
  Provider,
  computed,
  importProvidersFrom,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';

import { LanguageCode } from '../core/models/language.model';
import { LanguageService } from '../core/services/language.service';
import arabicTranslation from '../core/translations/ar.json';
import englishTranslation from '../core/translations/en.json';

export function provideActiveLanguage(language: LanguageCode): Provider {
  const activeLanguage = signal(language);
  return {
    provide: LanguageService,
    useValue: {
      activeLanguage,
      otherLanguage: computed(() => (activeLanguage() === 'en' ? 'ar' : 'en')),
      switchLanguage: () => Promise.resolve(),
    },
  };
}

export function switchTestTranslationsToArabic(): void {
  const translocoService = TestBed.inject(TranslocoService);
  translocoService.setTranslation(arabicTranslation, 'ar');
  translocoService.setActiveLang('ar');
}

export function provideTestTranslations(): EnvironmentProviders[] {
  return [
    importProvidersFrom(
      TranslocoTestingModule.forRoot({
        langs: { en: englishTranslation },
        translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        preloadLangs: true,
      }),
    ),
    provideTranslocoMessageformat(),
  ];
}
