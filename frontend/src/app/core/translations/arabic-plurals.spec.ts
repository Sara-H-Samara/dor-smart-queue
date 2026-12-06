import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import arabicTranslation from './ar.json';

const ARABIC_INDIC_DIGITS = /[٠-٩۰-۹]/;

function arabicText(key: string, parameters: Record<string, number | string>): string {
  const translocoService = TestBed.inject(TranslocoService);
  translocoService.setTranslation(arabicTranslation, 'ar');
  translocoService.setActiveLang('ar');
  return translocoService.translate(key, parameters);
}

function allTextsOf(translation: object): string[] {
  return Object.values(translation).flatMap((value) =>
    typeof value === 'object' && value !== null ? allTextsOf(value) : [String(value)],
  );
}

describe('Arabic plurals', () => {
  it.each([
    [0, 'أنت التالي'],
    [1, 'أمامك شخص واحد'],
    [2, 'أمامك شخصان'],
    [3, 'أمامك 3 أشخاص'],
    [11, 'أمامك 11 شخصًا'],
    [100, 'أمامك 100 شخص'],
  ])('uses the right form for %i people ahead', (count, expectedText) => {
    expect(arabicText('student.ticket.peopleAhead', { count })).toBe(expectedText);
  });

  it.each([
    [0, 'لا أحد في الانتظار لخدمة Registration'],
    [1, 'شخص واحد في الانتظار لخدمة Registration'],
    [2, 'شخصان في الانتظار لخدمة Registration'],
    [5, '5 أشخاص في الانتظار لخدمة Registration'],
    [15, '15 شخصًا في الانتظار لخدمة Registration'],
    [100, '100 شخص في الانتظار لخدمة Registration'],
  ])('uses the right form for %i waiting at the staff desk', (count, expectedText) => {
    expect(arabicText('staff.callNext.waitingCount', { count, serviceName: 'Registration' })).toBe(
      expectedText,
    );
  });

  it.each([
    [1, 'شخص واحد آخر في الانتظار'],
    [2, 'شخصان آخران في الانتظار'],
    [4, '4 أشخاص آخرون في الانتظار'],
    [15, '15 شخصًا آخر في الانتظار'],
    [100, '100 شخص آخر في الانتظار'],
  ])('uses the right form for %i more people waiting on the TV screen', (count, expectedText) => {
    expect(arabicText('tv.moreWaiting', { count })).toBe(expectedText);
  });

  it.each([
    [1, 'حوالي دقيقة واحدة'],
    [2, 'حوالي دقيقتين'],
    [5, 'حوالي 5 دقائق'],
    [15, 'حوالي 15 دقيقة'],
    [120, 'حوالي 120 دقيقة'],
  ])('uses the right form for a wait of %i minutes', (minutes, expectedText) => {
    expect(arabicText('student.ticket.estimatedWait', { minutes })).toBe(expectedText);
  });

  it.each([
    [0, 'سنخبرك عندما تصبح التالي'],
    [1, 'سنخبرك عندما يبقى أمامك شخص واحد'],
    [2, 'سنخبرك عندما يبقى أمامك شخصان'],
    [4, 'سنخبرك عندما يبقى أمامك 4 أشخاص'],
    [25, 'سنخبرك عندما يبقى أمامك 25 شخصًا'],
    [101, 'سنخبرك عندما يبقى أمامك 101 شخص'],
  ])('uses the right form for an alert at %i people ahead', (count, expectedText) => {
    expect(arabicText('student.ticket.alertPromise', { count })).toBe(expectedText);
  });

  it('writes large numbers with Western digits and no separator', () => {
    const text = arabicText('student.ticket.peopleAhead', { count: 1234 });

    expect(text).toContain('1234');
    expect(text).not.toMatch(ARABIC_INDIC_DIGITS);
  });

  it('uses no locale-formatted number placeholder in any Arabic text', () => {
    expect(allTextsOf(arabicTranslation).filter((text) => text.includes('#'))).toEqual([]);
  });
});
