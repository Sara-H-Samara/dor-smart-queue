import { EnvironmentProviders, importProvidersFrom } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';

import englishTranslation from '../core/translations/en.json';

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
