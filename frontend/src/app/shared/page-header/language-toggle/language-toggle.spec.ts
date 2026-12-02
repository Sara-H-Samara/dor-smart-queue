import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LanguageCode } from '../../../core/models/language.model';
import { LanguageService } from '../../../core/services/language.service';
import { LanguageToggle } from './language-toggle';

describe('LanguageToggle', () => {
  let activeLanguage: ReturnType<typeof signal<LanguageCode>>;
  let switchLanguage: ReturnType<typeof vi.fn>;

  function renderToggle(startLanguage: LanguageCode): ComponentFixture<LanguageToggle> {
    activeLanguage = signal<LanguageCode>(startLanguage);
    const otherLanguage = computed<LanguageCode>(() => (activeLanguage() === 'en' ? 'ar' : 'en'));
    switchLanguage = vi.fn(() => activeLanguage.set(otherLanguage()));
    TestBed.configureTestingModule({
      providers: [
        { provide: LanguageService, useValue: { activeLanguage, otherLanguage, switchLanguage } },
      ],
    });
    const fixture = TestBed.createComponent(LanguageToggle);
    fixture.detectChanges();
    return fixture;
  }

  function toggleButton(fixture: ComponentFixture<LanguageToggle>): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
  }

  it('shows a button named العربية while English is active', () => {
    const fixture = renderToggle('en');

    expect(toggleButton(fixture).textContent?.trim()).toBe('العربية');
    expect(toggleButton(fixture).getAttribute('type')).toBe('button');
  });

  it('shows a button named English while Arabic is active', () => {
    const fixture = renderToggle('ar');

    expect(toggleButton(fixture).textContent?.trim()).toBe('English');
  });

  it.each([
    ['en', 'ar'],
    ['ar', 'en'],
  ] as const)(
    'marks the button label with the language it names (active: %s)',
    (startLanguage, namedLanguage) => {
      const fixture = renderToggle(startLanguage);

      expect(toggleButton(fixture).querySelector('span')?.getAttribute('lang')).toBe(namedLanguage);
    },
  );

  it('switches the language when the button is clicked', async () => {
    const fixture = renderToggle('en');

    toggleButton(fixture).click();
    await fixture.whenStable();

    expect(switchLanguage).toHaveBeenCalledTimes(1);
    expect(toggleButton(fixture).textContent?.trim()).toBe('English');
  });
});
