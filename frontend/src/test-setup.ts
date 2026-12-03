import { TestBed } from '@angular/core/testing';
import { beforeEach } from 'vitest';

import { provideTestTranslations } from './app/testing/test-translations';

beforeEach(() => {
  TestBed.configureTestingModule({ providers: provideTestTranslations() });
});
