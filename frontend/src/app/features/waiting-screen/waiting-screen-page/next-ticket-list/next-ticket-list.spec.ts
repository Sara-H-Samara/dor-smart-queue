import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NextTicketOnScreen } from '../../../../core/models/waiting-room.model';
import {
  provideActiveLanguage,
  switchTestTranslationsToArabic,
} from '../../../../testing/test-translations';
import { NextTicketList } from './next-ticket-list';

const nextTickets: NextTicketOnScreen[] = [
  { ticketCode: 'R-015', serviceName: 'Registration' },
  { ticketCode: 'D-008', serviceName: 'Documents' },
];

describe('NextTicketList', () => {
  let fixture: ComponentFixture<NextTicketList>;

  function renderWith(tickets: NextTicketOnScreen[], moreWaitingCount: number): HTMLElement {
    fixture = TestBed.createComponent(NextTicketList);
    fixture.componentRef.setInput('nextTickets', tickets);
    fixture.componentRef.setInput('moreWaitingCount', moreWaitingCount);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function textsOf(listElement: HTMLElement, selector: string): (string | undefined)[] {
    return Array.from(listElement.querySelectorAll(selector)).map((element) =>
      element.textContent?.trim(),
    );
  }

  it('shows each next ticket code with its service name', () => {
    const listElement = renderWith(nextTickets, 0);

    expect(textsOf(listElement, '.next-ticket-code')).toEqual(['R-015', 'D-008']);
    expect(textsOf(listElement, '.next-ticket-service')).toEqual(['Registration', 'Documents']);
  });

  it('shows how many more people are waiting', () => {
    const listElement = renderWith(nextTickets, 4);

    expect(textsOf(listElement, '.more-waiting')).toEqual(['4 more waiting']);
  });

  it('shows the Arabic plural form of the more waiting line when the language is Arabic', () => {
    switchTestTranslationsToArabic();

    const listElement = renderWith(nextTickets, 4);

    expect(textsOf(listElement, '.more-waiting')).toEqual(['4 أشخاص آخرون في الانتظار']);
  });

  it('shows the Arabic note when no ticket is waiting and the language is Arabic', () => {
    switchTestTranslationsToArabic();

    const listElement = renderWith([], 0);

    expect(textsOf(listElement, '.no-one-waiting')).toEqual(['لا أحد في الانتظار']);
  });

  it('hides the more waiting line when nobody else is waiting', () => {
    const listElement = renderWith(nextTickets, 0);

    expect(listElement.querySelector('.more-waiting')).toBeNull();
  });

  it('shows a note instead of the list when no ticket is waiting', () => {
    const listElement = renderWith([], 0);

    expect(textsOf(listElement, '.no-one-waiting')).toEqual(['No one is waiting']);
    expect(listElement.querySelector('.next-tickets')).toBeNull();
  });
});

describe('NextTicketList when the language is Arabic', () => {
  it('shows the Arabic service name of each next ticket', () => {
    TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
    switchTestTranslationsToArabic();
    const fixture = TestBed.createComponent(NextTicketList);
    fixture.componentRef.setInput('nextTickets', nextTickets);
    fixture.componentRef.setInput('moreWaitingCount', 0);
    fixture.detectChanges();

    const shownServices = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.next-ticket-service'),
    ).map((serviceElement) => serviceElement.textContent?.trim());

    expect(shownServices).toEqual(['التسجيل', 'الوثائق']);
  });
});
