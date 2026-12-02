import { TestBed } from '@angular/core/testing';

import { LanguageCode } from '../models/language.model';
import { LanguageChoiceStorage } from './language-choice-storage';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  let savedLanguages: LanguageCode[];

  function createService(savedLanguage: LanguageCode | null = null): LanguageService {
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
      ],
    });
    return TestBed.inject(LanguageService);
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

  it('switches from English to Arabic and saves the choice', () => {
    const languageService = createService();

    languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('ar');
    expect(savedLanguages).toEqual(['ar']);
  });

  it('switches from Arabic to English and saves the choice', () => {
    const languageService = createService('ar');

    languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('en');
    expect(savedLanguages).toEqual(['en']);
  });

  it('puts lang and dir on the html element after switching', () => {
    const languageService = createService();
    const htmlElement = document.documentElement;

    languageService.switchLanguage();
    expect([htmlElement.lang, htmlElement.dir]).toEqual(['ar', 'rtl']);

    languageService.switchLanguage();
    expect([htmlElement.lang, htmlElement.dir]).toEqual(['en', 'ltr']);
  });

  it('keeps the chosen language for this visit when storage is blocked', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LanguageChoiceStorage, useValue: { read: () => null, save: () => undefined } },
      ],
    });
    const languageService = TestBed.inject(LanguageService);

    languageService.switchLanguage();

    expect(languageService.activeLanguage()).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
  });
});
