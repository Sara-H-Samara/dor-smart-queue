import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LanguageCode } from '../models/language.model';
import { LanguageService } from '../services/language.service';
import { CatalogDisplayNamePipe } from './catalog-display-name.pipe';

@Component({
  imports: [CatalogDisplayNamePipe],
  template: '<span>{{ name | catalogDisplayName }}</span>',
})
class NameHost {
  name = 'Registration';
}

describe('CatalogDisplayNamePipe', () => {
  const activeLanguage = signal<LanguageCode>('en');

  function shownText(): string {
    const fixture = TestBed.createComponent(NameHost);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('span').textContent;
  }

  beforeEach(() => {
    activeLanguage.set('en');
    TestBed.configureTestingModule({
      providers: [{ provide: LanguageService, useValue: { activeLanguage } }],
    });
  });

  it('shows the English name when the language is English', () => {
    expect(shownText()).toBe('Registration');
  });

  it('shows the Arabic name when the language is Arabic', () => {
    activeLanguage.set('ar');

    expect(shownText()).toBe('التسجيل');
  });

  it('shows the new name in the same template after the language changes', () => {
    const fixture = TestBed.createComponent(NameHost);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('span');
    expect(span.textContent).toBe('Registration');

    activeLanguage.set('ar');
    fixture.detectChanges();

    expect(span.textContent).toBe('التسجيل');
  });
});
