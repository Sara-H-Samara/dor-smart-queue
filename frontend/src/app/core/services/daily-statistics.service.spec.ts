import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { DailyStatisticsService } from './daily-statistics.service';

const DAILY_STATISTICS_URL = `${environment.apiUrl}/api/admin/statistics/daily`;

describe('DailyStatisticsService', () => {
  let dailyStatisticsService: DailyStatisticsService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    dailyStatisticsService = TestBed.inject(DailyStatisticsService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  it('sends no date parameter when no date is given', () => {
    dailyStatisticsService.loadDailyStatistics(null).subscribe();

    const request = httpTesting.expectOne((sent) => sent.url === DAILY_STATISTICS_URL);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('date')).toBe(false);
  });

  it('sends the chosen date as the date parameter', () => {
    dailyStatisticsService.loadDailyStatistics('2026-11-28').subscribe();

    const request = httpTesting.expectOne((sent) => sent.url === DAILY_STATISTICS_URL);
    expect(request.request.params.get('date')).toBe('2026-11-28');
  });

  it('returns the statistics from the server', () => {
    const statistics = {
      date: '2026-11-29',
      servedCount: 42,
      noShowCount: 3,
      cancelledCount: 5,
      averageWaitSeconds: null,
    };
    let receivedStatistics: unknown;
    dailyStatisticsService
      .loadDailyStatistics(null)
      .subscribe((dailyStatistics) => (receivedStatistics = dailyStatistics));

    httpTesting.expectOne((sent) => sent.url === DAILY_STATISTICS_URL).flush(statistics);

    expect(receivedStatistics).toEqual(statistics);
  });
});
