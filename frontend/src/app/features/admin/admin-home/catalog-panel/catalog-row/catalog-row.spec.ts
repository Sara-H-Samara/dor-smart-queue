import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  provideActiveLanguage,
  switchTestTranslationsToArabic,
} from '../../../../../testing/test-translations';
import { CatalogRow } from './catalog-row';

describe('CatalogRow', () => {
  let fixture: ComponentFixture<CatalogRow>;
  let rowElement: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(CatalogRow);
    fixture.componentRef.setInput('item', { id: 1, name: 'Registration', code: 'R', active: true });
    fixture.componentRef.setInput('tileText', 'R');
    fixture.componentRef.setInput('editLabel', 'Edit Registration');
    rowElement = fixture.nativeElement as HTMLElement;
  });

  it('emits an active change when the switch is clicked', () => {
    const emittedEvents: unknown[] = [];
    fixture.componentInstance.activeChanged.subscribe(() => emittedEvents.push(true));
    fixture.detectChanges();

    rowElement.querySelector<HTMLInputElement>('input[role="switch"]')?.click();

    expect(emittedEvents.length).toBe(1);
  });

  it('emits an edit request when the edit button is clicked', () => {
    const emittedEvents: unknown[] = [];
    fixture.componentInstance.editRequested.subscribe(() => emittedEvents.push(true));
    fixture.detectChanges();

    rowElement.querySelector<HTMLButtonElement>('.row-icon-button')?.click();

    expect(emittedEvents.length).toBe(1);
  });

  it('disables the switch and the edit button while busy', () => {
    fixture.componentRef.setInput('isBusy', true);

    fixture.detectChanges();

    expect(rowElement.querySelector<HTMLInputElement>('input[role="switch"]')?.disabled).toBe(true);
    expect(rowElement.querySelector<HTMLButtonElement>('.row-icon-button')?.disabled).toBe(true);
  });

  it('shows the desk icon instead of text when there is no tile text', () => {
    fixture.componentRef.setInput('tileText', null);

    fixture.detectChanges();

    expect(rowElement.querySelector('.notched-code-tile app-icon')).not.toBeNull();
    expect(rowElement.querySelector('.notched-code-tile')?.textContent?.trim()).toBe('');
  });

  it('labels the edit button with the label it was given', () => {
    fixture.detectChanges();

    expect(rowElement.querySelector('.row-icon-button')?.getAttribute('aria-label')).toBe(
      'Edit Registration',
    );
  });

  it('shows Active and the Arabic active text when the language is Arabic', () => {
    switchTestTranslationsToArabic();

    fixture.detectChanges();

    expect(rowElement.querySelector('.toggle-state')?.textContent?.trim()).toBe('مفعّل');
  });

  it('shows the Arabic inactive text for an inactive item when the language is Arabic', () => {
    switchTestTranslationsToArabic();
    fixture.componentRef.setInput('item', { id: 1, name: 'Registration', active: false });

    fixture.detectChanges();

    expect(rowElement.querySelector('.toggle-state')?.textContent?.trim()).toBe('معطّل');
  });

  it('shows Inactive and an unchecked switch for an inactive item', () => {
    fixture.componentRef.setInput('item', { id: 1, name: 'Registration', active: false });

    fixture.detectChanges();

    expect(rowElement.querySelector('.toggle-state')?.textContent?.trim()).toBe('Inactive');
    expect(rowElement.querySelector<HTMLInputElement>('input[role="switch"]')?.checked).toBe(false);
  });
});

describe('CatalogRow when the language is Arabic', () => {
  it('shows the stored English name and uses it as the switch label', () => {
    TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
    switchTestTranslationsToArabic();
    const fixture = TestBed.createComponent(CatalogRow);
    fixture.componentRef.setInput('item', { id: 1, name: 'Registration', code: 'R', active: true });
    fixture.componentRef.setInput('tileText', 'R');
    fixture.componentRef.setInput('editLabel', 'Edit Registration');
    fixture.detectChanges();
    const rowElement = fixture.nativeElement as HTMLElement;

    expect(rowElement.querySelector('.list-row-name')?.textContent?.trim()).toBe('Registration');
    expect(rowElement.querySelector('input[role="switch"]')?.getAttribute('aria-label')).toBe(
      'Registration',
    );
  });
});
