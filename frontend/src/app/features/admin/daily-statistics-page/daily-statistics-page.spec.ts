import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { DailyStatistics } from '../../../core/models/daily-statistics.model';
import { AuthService } from '../../../core/services/auth.service';
import { isolateText } from '../../../core/translations/isolate-text';
import { switchTestTranslationsToArabic } from '../../../testing/test-translations';
import { DailyStatisticsPage } from './daily-statistics-page';

const DAILY_STATISTICS_URL = `${environment.apiUrl}/api/admin/statistics/daily`;
const SERVER_TODAY = '2026-11-29';

const busyDay: DailyStatistics = {
  date: SERVER_TODAY,
  servedCount: 42,
  noShowCount: 3,
  cancelledCount: 5,
  averageWaitSeconds: 734,
};

function emptyDay(date: string): DailyStatistics {
  return { date, servedCount: 0, noShowCount: 0, cancelledCount: 0, averageWaitSeconds: null };
}

describe('DailyStatisticsPage', () => {
  let fixture: ComponentFixture<DailyStatisticsPage>;
  let pageElement: HTMLElement;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { logout: vi.fn() } },
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DailyStatisticsPage);
    pageElement = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  function expectStatisticsRequest(): TestRequest {
    return httpTesting.expectOne((request) => request.url === DAILY_STATISTICS_URL);
  }

  function expectNoStatisticsRequest(): void {
    httpTesting.expectNone((request) => request.url === DAILY_STATISTICS_URL);
  }

  function answerRequest(request: TestRequest, statistics: DailyStatistics): void {
    request.flush(statistics);
    fixture.detectChanges();
  }

  function failRequest(request: TestRequest, status: number, message?: string): void {
    request.flush(message === undefined ? null : { message }, { status, statusText: 'Error' });
    fixture.detectChanges();
  }

  function loadToday(statistics: DailyStatistics = busyDay): void {
    answerRequest(expectStatisticsRequest(), statistics);
  }

  function dateInput(): HTMLInputElement {
    return pageElement.querySelector<HTMLInputElement>('#statistics-date')!;
  }

  function chooseDate(date: string): void {
    dateInput().value = date;
    dateInput().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function click(selector: string): void {
    pageElement.querySelector<HTMLButtonElement>(selector)!.click();
    fixture.detectChanges();
  }

  function textOf(selector: string): string | undefined {
    return pageElement.querySelector(selector)?.textContent?.trim();
  }

  it('loads the statistics of today once without a date when the page opens', () => {
    const request = expectStatisticsRequest();

    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('date')).toBe(false);
    answerRequest(request, busyDay);
  });

  it('shows a back link to the admin page', () => {
    loadToday();

    const backLink = pageElement.querySelector<HTMLAnchorElement>('a.back-link')!;
    expect(backLink.textContent?.trim()).toBe('← Admin');
    expect(backLink.querySelector('.text-arrow[aria-hidden="true"]')?.textContent).toBe('←');
    expect(backLink.getAttribute('href')).toBe('/admin');
  });

  it('shows a loading notice while the statistics load', () => {
    expect(textOf('.notice[role="status"]')).toBe('Loading statistics…');

    loadToday();

    expect(pageElement.querySelector('.notice')).toBeNull();
    expect(textOf('.updating-status')).toBe('');
  });

  it('shows Updating… while a new day loads', () => {
    loadToday();

    chooseDate('2026-11-20');

    expect(pageElement.querySelector('.updating-status')?.getAttribute('role')).toBe('status');
    expect(textOf('.updating-status')).toBe('Updating…');
    answerRequest(expectStatisticsRequest(), { ...busyDay, date: '2026-11-20' });
  });

  it('clears the Updating text when the day has loaded', () => {
    loadToday();
    chooseDate('2026-11-20');

    answerRequest(expectStatisticsRequest(), { ...busyDay, date: '2026-11-20' });

    expect(textOf('.updating-status')).toBe('');
  });

  it('keeps the tiles at full contrast while a new day loads', () => {
    loadToday();

    chooseDate('2026-11-20');

    expect(pageElement.querySelector('.statistic-tiles')?.getAttribute('aria-busy')).toBe('true');
    expect(pageElement.querySelector('.is-refreshing')).toBeNull();
    answerRequest(expectStatisticsRequest(), { ...busyDay, date: '2026-11-20' });
  });

  it('shows served, no-show, cancelled and average wait', () => {
    loadToday();

    expect(textOf('.served-tile dd')).toBe('42');
    expect(textOf('.no-show-tile dd')).toBe('3');
    expect(textOf('.cancelled-tile dd')).toBe('5');
    expect(textOf('.average-wait-tile dd')).toBe('12 min');
  });

  it('shows zero for a count of zero', () => {
    loadToday({ ...busyDay, noShowCount: 0, cancelledCount: 0 });

    expect(textOf('.no-show-tile dd')).toBe('0');
    expect(textOf('.cancelled-tile dd')).toBe('0');
  });

  it('shows a dash read as no data when the average wait is null', () => {
    loadToday({ ...busyDay, averageWaitSeconds: null });

    const noDataMark = pageElement.querySelector('.average-wait-tile dd [role="img"]');
    expect(noDataMark?.textContent?.trim()).toBe('—');
    expect(noDataMark?.getAttribute('aria-label')).toBe('No data');
  });

  it('shows the empty state with the date when the day has no tickets', () => {
    loadToday(emptyDay(SERVER_TODAY));

    expect(textOf('.empty-state-title')).toBe(
      `No tickets on ${isolateText('Sunday 29 November 2026')}.`,
    );
    expect(pageElement.querySelector('.statistic-tiles')).toBeNull();
  });

  it('shows the tiles when only a called ticket gives the day an average wait', () => {
    loadToday({ ...emptyDay(SERVER_TODAY), averageWaitSeconds: 120 });

    expect(pageElement.querySelector('.empty-state')).toBeNull();
    expect(textOf('.served-tile dd')).toBe('0');
    expect(textOf('.average-wait-tile dd')).toBe('2 min');
  });

  it('fills the date picker with the date from the server', () => {
    loadToday();

    expect(dateInput().value).toBe(SERVER_TODAY);
  });

  it('does not allow a date after the server today', () => {
    loadToday();
    chooseDate('2026-11-20');
    answerRequest(expectStatisticsRequest(), { ...busyDay, date: '2026-11-20' });

    expect(dateInput().getAttribute('max')).toBe(SERVER_TODAY);
  });

  it('loads the chosen day when the date changes', () => {
    loadToday();

    chooseDate('2026-11-20');
    const request = expectStatisticsRequest();
    expect(request.request.params.get('date')).toBe('2026-11-20');
    answerRequest(request, { ...busyDay, date: '2026-11-20', servedCount: 7 });

    expect(textOf('.served-tile dd')).toBe('7');
    expect(dateInput().value).toBe('2026-11-20');
  });

  it('cancels the older request when a newer date is chosen', () => {
    loadToday();

    chooseDate('2026-11-20');
    const olderRequest = expectStatisticsRequest();
    chooseDate('2026-11-21');
    const newerRequest = expectStatisticsRequest();

    expect(olderRequest.cancelled).toBe(true);
    expect(newerRequest.request.params.get('date')).toBe('2026-11-21');
    answerRequest(newerRequest, { ...busyDay, date: '2026-11-21' });
  });

  it('sends no request while the year is incomplete', () => {
    loadToday();

    chooseDate('0002-11-20');
    chooseDate('0020-11-20');
    chooseDate('0202-11-20');

    expectNoStatisticsRequest();
    chooseDate('2026-11-20');
    answerRequest(expectStatisticsRequest(), { ...busyDay, date: '2026-11-20' });
  });

  it('sends no request for a date after the server today', () => {
    loadToday();

    chooseDate('2026-11-30');

    expectNoStatisticsRequest();
    chooseDate(SERVER_TODAY);
    answerRequest(expectStatisticsRequest(), busyDay);
  });

  it('sends no request when the date field is cleared', () => {
    loadToday();

    chooseDate('');

    expectNoStatisticsRequest();
  });

  it('goes back to today when today is pressed', () => {
    loadToday();
    chooseDate('2026-11-20');
    answerRequest(expectStatisticsRequest(), { ...busyDay, date: '2026-11-20' });

    click('.today-button');
    const request = expectStatisticsRequest();

    expect(request.request.params.has('date')).toBe(false);
    answerRequest(request, busyDay);
    expect(dateInput().value).toBe(SERVER_TODAY);
  });

  it('shows the server message when the date is not valid', () => {
    failRequest(expectStatisticsRequest(), 500);

    chooseDate('2026-11-30');
    failRequest(expectStatisticsRequest(), 400, 'The date cannot be in the future.');

    expect(textOf('[role="alert"]')).toBe('The date cannot be in the future.');
  });

  it('shows an error with a try again button when loading fails', () => {
    failRequest(expectStatisticsRequest(), 500);

    expect(textOf('[role="alert"]')).toBe('Could not load the statistics.');
    expect(textOf('.retry-button')).toBe('Try again');
  });

  it('loads the same day again when try again is pressed', () => {
    loadToday();
    chooseDate('2026-11-20');
    failRequest(expectStatisticsRequest(), 500);

    click('.retry-button');
    const request = expectStatisticsRequest();

    expect(request.request.params.get('date')).toBe('2026-11-20');
    answerRequest(request, { ...busyDay, date: '2026-11-20' });
    expect(pageElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows the connection message when the server cannot be reached', () => {
    expectStatisticsRequest().error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(textOf('[role="alert"]')).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
  });

  it('shows a message when access is forbidden', () => {
    failRequest(expectStatisticsRequest(), 403);

    expect(textOf('[role="alert"]')).toBe(
      'You do not have access to this page. Please sign in again.',
    );
  });

  it('leaves an expired session to the session handler without an error message', () => {
    failRequest(expectStatisticsRequest(), 401);

    expect(pageElement.querySelector('[role="alert"]')).toBeNull();
  });
});

describe('DailyStatisticsPage in Arabic', () => {
  let fixture: ComponentFixture<DailyStatisticsPage>;
  let pageElement: HTMLElement;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { logout: vi.fn() } },
      ],
    });
    switchTestTranslationsToArabic();
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DailyStatisticsPage);
    pageElement = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  function answer(statistics: DailyStatistics): void {
    httpTesting.expectOne((request) => request.url === DAILY_STATISTICS_URL).flush(statistics);
    fixture.detectChanges();
  }

  function textOf(selector: string): string | undefined {
    return pageElement.querySelector(selector)?.textContent?.trim();
  }

  it('shows the Arabic title, labels and loading notice', () => {
    expect(textOf('h1')).toBe('الإحصائيات اليومية');
    expect(textOf('label[for="statistics-date"]')).toBe('التاريخ');
    expect(textOf('.today-button')).toBe('اليوم');
    expect(textOf('.notice')).toBe('جارٍ تحميل الإحصائيات…');
    expect(textOf('.back-link')).toContain('الإدارة');
    answer(busyDay);
  });

  it('shows the Arabic tile names and the average wait with the Arabic minute unit', () => {
    answer(busyDay);

    expect(textOf('.served-tile dt')).toBe('تمت الخدمة');
    expect(textOf('.no-show-tile dt')).toBe('لم يحضر');
    expect(textOf('.cancelled-tile dt')).toBe('ملغاة');
    expect(textOf('.average-wait-tile dt')).toBe('متوسط الانتظار');
    expect(textOf('.average-wait-tile dd')).toBe('12 د');
    expect(textOf('.served-tile dd')).toBe('42');
  });

  it.each([
    [45, '45 ث'],
    [3600, '1 س'],
    [5400, '1 س 30 د'],
  ])('shows %i seconds as the Arabic text %s', (averageWaitSeconds, expectedText) => {
    answer({ ...busyDay, averageWaitSeconds });

    expect(textOf('.average-wait-tile dd')).toBe(expectedText);
  });

  it('shows the Arabic no data label on the dash when the average wait is null', () => {
    answer({ ...busyDay, averageWaitSeconds: null });

    const noDataMark = pageElement.querySelector('.average-wait-tile dd [role="img"]');
    expect(noDataMark?.textContent?.trim()).toBe('—');
    expect(noDataMark?.getAttribute('aria-label')).toBe('لا توجد بيانات');
  });

  it('shows the Arabic empty state with the English date isolated', () => {
    answer(emptyDay(SERVER_TODAY));

    expect(textOf('.empty-state-title')).toBe(
      `لا توجد تذاكر في ${isolateText('Sunday 29 November 2026')}.`,
    );
  });

  it('shows the Arabic load failure with an Arabic Try again button', () => {
    httpTesting
      .expectOne((request) => request.url === DAILY_STATISTICS_URL)
      .flush(null, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    expect(textOf('[role="alert"]')).toBe('تعذّر تحميل الإحصائيات.');
    expect(textOf('.retry-button')).toBe('أعد المحاولة');
  });

  it('shows the English server text when the server rejects the date', () => {
    httpTesting
      .expectOne((request) => request.url === DAILY_STATISTICS_URL)
      .flush({ message: 'The date is not valid.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(textOf('[role="alert"]')).toBe('The date is not valid.');
  });

  it('shows the Arabic message when access is forbidden', () => {
    httpTesting
      .expectOne((request) => request.url === DAILY_STATISTICS_URL)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(textOf('[role="alert"]')).toBe(
      'ليس لديك صلاحية الوصول إلى هذه الصفحة. سجّل الدخول من جديد.',
    );
  });
});
