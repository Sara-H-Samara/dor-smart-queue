import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CounterOnScreen } from '../../../../core/models/waiting-room.model';
import {
  provideActiveLanguage,
  switchTestTranslationsToArabic,
} from '../../../../testing/test-translations';
import { CounterTile } from './counter-tile';

const calledCounter: CounterOnScreen = {
  counterName: 'Counter 2',
  serviceName: 'Registration',
  ticketCode: 'R-014',
};

const idleCounter: CounterOnScreen = {
  counterName: 'Counter 3',
  serviceName: 'Documents',
  ticketCode: null,
};

describe('CounterTile', () => {
  let fixture: ComponentFixture<CounterTile>;

  function renderWithCounter(counter: CounterOnScreen): HTMLElement {
    fixture = TestBed.createComponent(CounterTile);
    fixture.componentRef.setInput('counter', counter);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the counter name, the service name and the ticket code of a called counter', () => {
    const tileElement = renderWithCounter(calledCounter);

    expect(tileElement.querySelector('.counter-name')?.textContent?.trim()).toBe('Counter 2');
    expect(tileElement.querySelector('.service-name')?.textContent?.trim()).toBe('Registration');
    expect(tileElement.querySelector('.ticket-code')?.textContent?.trim()).toBe('R-014');
    expect(tileElement.querySelector('.not-serving')).toBeNull();
  });

  it('keeps the ticket code inside a left-to-right bdi and the page direction on its span', () => {
    const tileElement = renderWithCounter(calledCounter);

    const codeElement = tileElement.querySelector('.ticket-code');
    expect(codeElement?.hasAttribute('dir')).toBe(false);
    expect(codeElement?.querySelector(':scope > bdi')?.getAttribute('dir')).toBe('ltr');
    expect(codeElement?.querySelector('bdi')?.textContent).toBe('R-014');
  });

  it('marks the tile as called when a ticket is called', () => {
    const tileElement = renderWithCounter(calledCounter);

    expect(tileElement.querySelector('.counter-tile-called')).not.toBeNull();
  });

  it('shows Not serving without a ticket code when no ticket is called', () => {
    const tileElement = renderWithCounter(idleCounter);

    expect(tileElement.querySelector('.not-serving')?.textContent?.trim()).toBe('Not serving');
    expect(tileElement.querySelector('.ticket-code')).toBeNull();
  });

  it('shows the Arabic text when no ticket is called and the language is Arabic', () => {
    switchTestTranslationsToArabic();

    const tileElement = renderWithCounter(idleCounter);

    expect(tileElement.querySelector('.not-serving')?.textContent?.trim()).toBe('لا يخدم الآن');
  });

  it('does not mark the tile as called when no ticket is called', () => {
    const tileElement = renderWithCounter(idleCounter);

    expect(tileElement.querySelector('.counter-tile-called')).toBeNull();
  });
});

describe('CounterTile when the language is Arabic', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
    switchTestTranslationsToArabic();
  });

  it('shows the Arabic counter name and the Arabic service name', () => {
    const fixture = TestBed.createComponent(CounterTile);
    fixture.componentRef.setInput('counter', calledCounter);
    fixture.detectChanges();
    const tileElement = fixture.nativeElement as HTMLElement;

    expect(tileElement.querySelector('.counter-name')?.textContent?.trim()).toBe('شباك 2');
    expect(tileElement.querySelector('.service-name')?.textContent?.trim()).toBe('التسجيل');
  });

  it('keeps the names of a counter and a service that are not known', () => {
    const fixture = TestBed.createComponent(CounterTile);
    fixture.componentRef.setInput('counter', {
      counterName: 'Front desk',
      serviceName: 'Library loans',
      ticketCode: null,
    });
    fixture.detectChanges();
    const tileElement = fixture.nativeElement as HTMLElement;

    expect(tileElement.querySelector('.counter-name')?.textContent?.trim()).toBe('Front desk');
    expect(tileElement.querySelector('.service-name')?.textContent?.trim()).toBe('Library loans');
  });
});
