import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { ACCESS_DENIED_MESSAGE, NO_CONNECTION_MESSAGE } from '../../../core/api-failure';
import { DailyStatistics } from '../../../core/models/daily-statistics.model';
import { AuthService } from '../../../core/services/auth.service';
import { DailyStatisticsPage } from './daily-statistics-page';
import { STATISTICS_LOAD_FAILED_MESSAGE } from './statistics-load-errors';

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

    expect(textOf('.empty-state-title')).toBe('No tickets on Sunday 29 November 2026.');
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

    expect(textOf('[role="alert"]')).toBe(STATISTICS_LOAD_FAILED_MESSAGE);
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

    expect(textOf('[role="alert"]')).toBe(NO_CONNECTION_MESSAGE);
  });

  it('shows a message when access is forbidden', () => {
    failRequest(expectStatisticsRequest(), 403);

    expect(textOf('[role="alert"]')).toBe(ACCESS_DENIED_MESSAGE);
  });

  it('leaves an expired session to the session handler without an error message', () => {
    failRequest(expectStatisticsRequest(), 401);

    expect(pageElement.querySelector('[role="alert"]')).toBeNull();
  });
});
