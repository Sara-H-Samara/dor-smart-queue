import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { LanguageCode } from '../models/language.model';
import { TranslationFileLoader } from '../translations/translation-file-loader';
import { LanguageChoiceStorage } from './language-choice-storage';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  let savedLanguages: LanguageCode[];

  function createService(
    savedLanguage: LanguageCode | null = null,
    languagesThatFailToLoad: LanguageCode[] = [],
  ): LanguageService {
    savedLanguages = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LanguageChoiceStorage,
          useValue: {
            read: () => savedLanguage,
            save: (language: LanguageCode) => savedLanguages.push(language),
          },
        },
        {
          provide: TranslationFileLoader,
          useValue: {
            getTranslation: (language: LanguageCode) =>
              languagesThatFailToLoad.includes(language)
                ? Promise.reject(new Error('The translation file could not be loaded.'))
                : Promise.resolve({ languageMarker: `marker-${language}` }),
          },
        },
      ],
    });
    return TestBed.inject(LanguageService);
  }

  function shownLanguageMarker(): string {
    return TestBed.inject(TranslocoService).translate('languageMarker');
  }

  afterEach(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  });

  it('uses English when nothing was saved', () => {
    const languageService = createService();

    expect(languageService.activeLanguage()).toBe('en');
    expect(languageService.otherLanguage()).toBe('ar');
  });

  it('uses the saved language', () => {
    const languageService = createService('ar');

    expect(languageService.activeLanguage()).toBe('ar');
    expect(languageService.otherLanguage()).toBe('en');
  });

  it('switches from English to Arabic and saves the choice', async () => {
    const languageService = createService();

    await languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('ar');
    expect(savedLanguages).toEqual(['ar']);
  });

  it('switches from Arabic to English and saves the choice', async () => {
    const languageService = createService('ar');

    await languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('en');
    expect(savedLanguages).toEqual(['en']);
  });

  it('chooses Arabic directly and saves the choice', async () => {
    const languageService = createService();

    await languageService.chooseLanguage('ar');

    expect(languageService.activeLanguage()).toBe('ar');
    expect(savedLanguages).toEqual(['ar']);
    expect(shownLanguageMarker()).toBe('marker-ar');
  });

  it('does not load or save anything when the chosen language is already active', async () => {
    const languageService = createService('ar');
    await languageService.loadActiveLanguage();

    await languageService.chooseLanguage('ar');

    expect(languageService.activeLanguage()).toBe('ar');
    expect(savedLanguages).toEqual([]);
  });

  it('puts lang and dir on the html element after switching', async () => {
    const languageService = createService();
    const htmlElement = document.documentElement;

    await languageService.switchLanguage();
    expect([htmlElement.lang, htmlElement.dir]).toEqual(['ar', 'rtl']);

    await languageService.switchLanguage();
    expect([htmlElement.lang, htmlElement.dir]).toEqual(['en', 'ltr']);
  });

  it('shows the texts of the new language after switching', async () => {
    const languageService = createService();

    await languageService.switchLanguage();

    expect(shownLanguageMarker()).toBe('marker-ar');
  });

  it('keeps the chosen language for this visit when storage is blocked', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LanguageChoiceStorage, useValue: { read: () => null, save: () => undefined } },
      ],
    });
    const languageService = TestBed.inject(LanguageService);

    await languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('keeps the current language and does not save a choice when the new language fails to load', async () => {
    const languageService = createService('en', ['ar']);
    await languageService.loadActiveLanguage();

    await languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('en');
    expect(savedLanguages).toEqual([]);
    expect([document.documentElement.lang, document.documentElement.dir]).toEqual(['en', 'ltr']);
    expect(shownLanguageMarker()).toBe('marker-en');
  });

  it('loads the saved language before the first render', async () => {
    const languageService = createService('ar');

    await languageService.loadActiveLanguage();

    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('ar');
    expect(shownLanguageMarker()).toBe('marker-ar');
  });

  it('starts in English without saving when the saved language fails to load', async () => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    const languageService = createService('ar', ['ar']);

    await languageService.loadActiveLanguage();

    expect(languageService.activeLanguage()).toBe('en');
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('en');
    expect(shownLanguageMarker()).toBe('marker-en');
    expect([document.documentElement.lang, document.documentElement.dir]).toEqual(['en', 'ltr']);
    expect(savedLanguages).toEqual([]);
  });
});
