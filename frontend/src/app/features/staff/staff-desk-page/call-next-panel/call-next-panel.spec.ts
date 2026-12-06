import { ComponentFixture, TestBed } from '@angular/core/testing';

import { isolateText } from '../../../../core/translations/isolate-text';
import {
  provideActiveLanguage,
  switchTestTranslationsToArabic,
} from '../../../../testing/test-translations';
import { CallNextPanel } from './call-next-panel';

describe('CallNextPanel', () => {
  let fixture: ComponentFixture<CallNextPanel>;
  let panelElement: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(CallNextPanel);
    fixture.componentRef.setInput('canCallNext', true);
    panelElement = fixture.nativeElement as HTMLElement;
  });

  function callNextButton(): HTMLButtonElement {
    return panelElement.querySelector<HTMLButtonElement>('.call-next-button')!;
  }

  it('enables the button when calling next is allowed', () => {
    fixture.detectChanges();

    expect(callNextButton().textContent?.trim()).toBe('Call next');
    expect(callNextButton().disabled).toBe(false);
  });

  it('disables the button when calling next is not allowed', () => {
    fixture.componentRef.setInput('canCallNext', false);

    fixture.detectChanges();

    expect(callNextButton().disabled).toBe(true);
  });

  it('disables the button while a call is running', () => {
    fixture.componentRef.setInput('isCalling', true);

    fixture.detectChanges();

    expect(callNextButton().disabled).toBe(true);
  });

  it('shows how many are waiting for the service', () => {
    fixture.componentRef.setInput('waitingCount', 3);
    fixture.componentRef.setInput('serviceName', 'Course registration');

    fixture.detectChanges();

    expect(panelElement.querySelector('.waiting-count')?.textContent?.trim()).toBe(
      `3 waiting for ${isolateText('Course registration')}`,
    );
  });

  it.each([
    [0, 'لا أحد في الانتظار لخدمة'],
    [1, 'شخص واحد في الانتظار لخدمة'],
    [2, 'شخصان في الانتظار لخدمة'],
    [5, '5 أشخاص في الانتظار لخدمة'],
    [15, '15 شخصًا في الانتظار لخدمة'],
    [100, '100 شخص في الانتظار لخدمة'],
  ])('shows the Arabic plural form when %i are waiting', (waitingCount, expectedStart) => {
    switchTestTranslationsToArabic();
    fixture.componentRef.setInput('waitingCount', waitingCount);
    fixture.componentRef.setInput('serviceName', 'Registration');

    fixture.detectChanges();

    expect(panelElement.querySelector('.waiting-count')?.textContent?.trim()).toBe(
      `${expectedStart} ${isolateText('Registration')}`,
    );
  });

  it('shows the Arabic call next button when the language is Arabic', () => {
    switchTestTranslationsToArabic();

    fixture.detectChanges();

    expect(callNextButton().textContent?.trim()).toBe('نادِ التالي');
  });

  it('shows zero waiting and keeps the button enabled', () => {
    fixture.componentRef.setInput('waitingCount', 0);
    fixture.componentRef.setInput('serviceName', 'Course registration');

    fixture.detectChanges();

    expect(panelElement.querySelector('.waiting-count')?.textContent?.trim()).toBe(
      `0 waiting for ${isolateText('Course registration')}`,
    );
    expect(callNextButton().disabled).toBe(false);
  });

  it('shows no waiting line when the waiting count is unknown', () => {
    fixture.detectChanges();

    expect(panelElement.querySelector('.waiting-count')).toBeNull();
  });

  it('emits a call-next request when the button is clicked', () => {
    const callNextRequested = vi.fn();
    fixture.componentInstance.callNextRequested.subscribe(callNextRequested);
    fixture.detectChanges();

    callNextButton().click();

    expect(callNextRequested).toHaveBeenCalledTimes(1);
  });
});

describe('CallNextPanel when the language is Arabic', () => {
  it('shows the isolated Arabic service name in the waiting count', () => {
    TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
    switchTestTranslationsToArabic();
    const fixture = TestBed.createComponent(CallNextPanel);
    fixture.componentRef.setInput('canCallNext', true);
    fixture.componentRef.setInput('waitingCount', 3);
    fixture.componentRef.setInput('serviceName', 'Registration');
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.waiting-count')?.textContent,
    ).toContain(isolateText('التسجيل'));
  });
});
