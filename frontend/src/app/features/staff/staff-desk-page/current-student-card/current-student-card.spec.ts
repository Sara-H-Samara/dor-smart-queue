import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CalledStudent } from '../../../../core/models/staff-desk.model';
import { isolateText } from '../../../../core/translations/isolate-text';
import {
  provideActiveLanguage,
  switchTestTranslationsToArabic,
} from '../../../../testing/test-translations';
import { CurrentStudentCard } from './current-student-card';

const calledStudent: CalledStudent = {
  id: 14,
  ticketCode: 'R-014',
  studentName: 'Sample Student',
  status: 'CALLED',
  calledAt: '2026-11-16T09:30:00',
  counterName: 'Counter 2',
  millisecondsUntilNoShow: null,
  noShowTimeoutSeconds: null,
  noShowDeadline: null,
};

describe('CurrentStudentCard', () => {
  let fixture: ComponentFixture<CurrentStudentCard>;
  let cardElement: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(CurrentStudentCard);
    cardElement = fixture.nativeElement as HTMLElement;
  });

  function buttonWithText(text: string): HTMLButtonElement | undefined {
    return Array.from(cardElement.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    );
  }

  it('shows the name, code and called chip for a called student', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(cardElement.querySelector('.service-name')?.textContent?.trim()).toBe('Sample Student');
    expect(cardElement.querySelector('.ticket-code')?.textContent?.trim()).toBe('R-014');
    expect(cardElement.querySelector('.state-chip')?.textContent?.trim()).toBe('Called');
    expect(cardElement.querySelector('article')?.getAttribute('aria-label')).toBe(
      `Ticket ${isolateText('R-014')}`,
    );
  });

  it('shows the Arabic texts of a called student when the language is Arabic', () => {
    switchTestTranslationsToArabic();
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(cardElement.querySelector('.current-student-heading')?.textContent?.trim()).toBe(
      'الطالب الحالي',
    );
    expect(cardElement.querySelector('.state-chip')?.textContent?.trim()).toBe('تم النداء');
    expect(cardElement.querySelector('.ticket-status b')?.textContent?.trim()).toBe(
      `تم النداء إلى ${isolateText('Counter 2')}`,
    );
    expect(cardElement.querySelector('.btn-done')?.textContent?.trim()).toBe('تمت الخدمة');
    expect(cardElement.querySelector('.btn-no-show')?.textContent?.trim()).toBe('لم يحضر');
  });

  it('keeps the ticket code inside a left-to-right bdi', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    const isolatedCode = cardElement.querySelector('.ticket-code > bdi');
    expect(isolatedCode?.getAttribute('dir')).toBe('ltr');
    expect(isolatedCode?.textContent).toBe('R-014');
  });

  it('shows the called-to-counter line when the counter has a name', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(cardElement.querySelector('.ticket-status b')?.textContent?.trim()).toBe(
      `Called to ${isolateText('Counter 2')}`,
    );
  });

  it('shows only the called line when the counter has no name', () => {
    fixture.componentRef.setInput('student', { ...calledStudent, counterName: null });

    fixture.detectChanges();

    expect(cardElement.querySelector('.ticket-status b')?.textContent?.trim()).toBe('Called');
  });

  it('shows the idle line on a quiet ticket when nobody is called', () => {
    fixture.componentRef.setInput('student', null);

    fixture.detectChanges();

    expect(cardElement.querySelector('.idle-ticket-message')?.textContent?.trim()).toBe(
      'No student at your desk',
    );
    expect(cardElement.querySelector('.idle-ticket app-icon')).toBeNull();
    expect(cardElement.querySelector('.empty-state')).toBeNull();
    expect(cardElement.querySelector('article')).toBeNull();
  });

  it('shows the idle ticket without a stub when nobody is called', () => {
    fixture.componentRef.setInput('student', null);

    fixture.detectChanges();

    expect(cardElement.querySelector('.idle-ticket')).not.toBeNull();
    expect(cardElement.querySelector('.ticket-stub')).toBeNull();
  });

  it('shows the stub with two outcome buttons for a called student', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(cardElement.querySelector('.ticket-stub')).not.toBeNull();
    expect(cardElement.querySelectorAll('.ticket-stub button')).toHaveLength(2);
  });

  it('styles the No-show button as destructive', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(buttonWithText('No-show')?.classList).toContain('btn-destructive');
    expect(buttonWithText('Served')?.classList).not.toContain('btn-destructive');
  });

  it('shows no buttons when nobody is called', () => {
    fixture.componentRef.setInput('student', null);

    fixture.detectChanges();

    expect(cardElement.querySelectorAll('button').length).toBe(0);
  });

  it('shows the ticket and no idle line for a called student', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(cardElement.querySelector('.idle-ticket-message')).toBeNull();
    expect(cardElement.querySelector('.ticket-code')?.textContent?.trim()).toBe('R-014');
  });

  it('emits a done request when Served is clicked', () => {
    const doneRequested = vi.fn();
    const noShowRequested = vi.fn();
    fixture.componentInstance.doneRequested.subscribe(doneRequested);
    fixture.componentInstance.noShowRequested.subscribe(noShowRequested);
    fixture.componentRef.setInput('student', calledStudent);
    fixture.detectChanges();

    buttonWithText('Served')?.click();

    expect(doneRequested).toHaveBeenCalledTimes(1);
    expect(noShowRequested).not.toHaveBeenCalled();
  });

  it('emits a no-show request when No-show is clicked', () => {
    const doneRequested = vi.fn();
    const noShowRequested = vi.fn();
    fixture.componentInstance.doneRequested.subscribe(doneRequested);
    fixture.componentInstance.noShowRequested.subscribe(noShowRequested);
    fixture.componentRef.setInput('student', calledStudent);
    fixture.detectChanges();

    buttonWithText('No-show')?.click();

    expect(noShowRequested).toHaveBeenCalledTimes(1);
    expect(doneRequested).not.toHaveBeenCalled();
  });

  it('disables both buttons while submitting', () => {
    fixture.componentRef.setInput('student', calledStudent);
    fixture.componentRef.setInput('isSubmitting', true);

    fixture.detectChanges();

    expect(buttonWithText('Served')?.disabled).toBe(true);
    expect(buttonWithText('No-show')?.disabled).toBe(true);
  });

  describe('no-show countdown', () => {
    const startTime = new Date('2026-11-30T09:30:00Z').getTime();
    const studentWithCountdown: CalledStudent = {
      ...calledStudent,
      millisecondsUntilNoShow: 83_000,
      noShowTimeoutSeconds: 120,
      noShowDeadline: startTime + 83_000,
    };

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(startTime);
    });

    afterEach(() => vi.useRealTimers());

    function countdownTimerText(): string {
      return (cardElement.querySelector('app-no-show-countdown [role="timer"]')?.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    it('shows the staff countdown in the ticket body for a called student', () => {
      fixture.componentRef.setInput('student', studentWithCountdown);

      fixture.detectChanges();

      const countdownElement = cardElement.querySelector('.ticket-body app-no-show-countdown');
      expect(countdownElement?.classList).toContain('for-staff');
      expect(countdownTimerText()).toBe('No-show in 1:23');
      expect(cardElement.querySelector('.ticket-stub app-no-show-countdown')).toBeNull();
    });

    it('counts down while the card stays on screen', () => {
      fixture.componentRef.setInput('student', studentWithCountdown);
      fixture.detectChanges();

      vi.advanceTimersByTime(3_000);
      fixture.detectChanges();

      expect(countdownTimerText()).toBe('No-show in 1:20');
    });

    it('shows no countdown when the called student has no countdown', () => {
      fixture.componentRef.setInput('student', calledStudent);

      fixture.detectChanges();

      expect(cardElement.querySelector('app-no-show-countdown')).toBeNull();
    });

    it('shows no countdown for a student who is no longer called', () => {
      fixture.componentRef.setInput('student', { ...studentWithCountdown, status: 'DONE' });

      fixture.detectChanges();

      expect(cardElement.querySelector('app-no-show-countdown')).toBeNull();
    });

    it('removes the countdown and its timer when nobody is called any more', () => {
      fixture.componentRef.setInput('student', studentWithCountdown);
      fixture.detectChanges();
      expect(vi.getTimerCount()).toBe(1);

      fixture.componentRef.setInput('student', null);
      fixture.detectChanges();

      expect(cardElement.querySelector('app-no-show-countdown')).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('enables both buttons when not submitting', () => {
    fixture.componentRef.setInput('student', calledStudent);

    fixture.detectChanges();

    expect(buttonWithText('Served')?.disabled).toBe(false);
    expect(buttonWithText('No-show')?.disabled).toBe(false);
  });
});

describe('CurrentStudentCard when the language is Arabic', () => {
  it('shows the isolated Arabic counter name in the called chip', () => {
    TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
    switchTestTranslationsToArabic();
    const fixture = TestBed.createComponent(CurrentStudentCard);
    fixture.componentRef.setInput('student', calledStudent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(isolateText('شباك 2'));
  });
});
