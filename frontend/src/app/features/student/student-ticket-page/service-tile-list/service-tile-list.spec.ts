import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActiveService } from '../../../../core/models/active-service.model';
import { provideActiveLanguage } from '../../../../testing/test-translations';
import { ServiceTileList } from './service-tile-list';

const serviceWithOpenCounter: ActiveService = {
  id: 1,
  name: 'Registration',
  code: 'R',
  active: true,
  hasOpenCounter: true,
};

const serviceWithoutOpenCounter: ActiveService = {
  id: 2,
  name: 'Documents',
  code: 'D',
  active: true,
  hasOpenCounter: false,
};

describe('ServiceTileList', () => {
  let fixture: ComponentFixture<ServiceTileList>;
  let chosenServices: ActiveService[];

  function renderWithServices(services: ActiveService[], isTakingTicket = false): void {
    fixture = TestBed.createComponent(ServiceTileList);
    chosenServices = [];
    fixture.componentInstance.serviceChosen.subscribe((service) => chosenServices.push(service));
    fixture.componentRef.setInput('services', services);
    fixture.componentRef.setInput('isTakingTicket', isTakingTicket);
    fixture.detectChanges();
  }

  function tileButtons(): HTMLButtonElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
  }

  it('shows the no-counter note and marks the tile aria-disabled when no counter is open', () => {
    renderWithServices([serviceWithoutOpenCounter]);

    const tileButton = tileButtons()[0];
    const noteId = tileButton.getAttribute('aria-describedby');
    const noteElement = (fixture.nativeElement as HTMLElement).querySelector(`#${noteId}`);
    expect(noteId).toBe('service-note-2');
    expect(noteElement?.textContent?.trim()).toBe('No counter open right now');
    expect(tileButton.getAttribute('aria-disabled')).toBe('true');
    expect(tileButton.disabled).toBe(false);
  });

  it('emits nothing when a service without an open counter is chosen', () => {
    renderWithServices([serviceWithoutOpenCounter]);

    tileButtons()[0].click();

    expect(chosenServices).toEqual([]);
  });

  it('emits the service when a service with an open counter is chosen', () => {
    renderWithServices([serviceWithOpenCounter]);

    tileButtons()[0].click();

    expect(chosenServices).toEqual([serviceWithOpenCounter]);
  });

  it('shows no note and no aria attributes when the service has an open counter', () => {
    renderWithServices([serviceWithOpenCounter]);

    const tileButton = tileButtons()[0];
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('No counter open');
    expect(tileButton.hasAttribute('aria-disabled')).toBe(false);
    expect(tileButton.hasAttribute('aria-describedby')).toBe(false);
  });

  it('disables every tile while a ticket is being taken', () => {
    renderWithServices([serviceWithOpenCounter, serviceWithoutOpenCounter], true);

    expect(tileButtons().map((tileButton) => tileButton.disabled)).toEqual([true, true]);
  });
});

describe('ServiceTileList when the language is Arabic', () => {
  it('shows the Arabic name of a known service and keeps the name of an unknown service', () => {
    TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
    const fixture = TestBed.createComponent(ServiceTileList);
    fixture.componentRef.setInput('services', [
      serviceWithOpenCounter,
      { ...serviceWithOpenCounter, id: 3, name: 'Library loans' },
    ]);
    fixture.detectChanges();

    const shownNames = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.service-name'),
    ).map((nameElement) => nameElement.textContent?.trim());

    expect(shownNames).toEqual(['التسجيل', 'Library loans']);
  });
});
