import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DailyStatistics } from '../models/daily-statistics.model';

@Injectable({ providedIn: 'root' })
export class DailyStatisticsService {
  private readonly http = inject(HttpClient);
  private readonly dailyStatisticsUrl = `${environment.apiUrl}/api/admin/statistics/daily`;

  loadDailyStatistics(date: string | null): Observable<DailyStatistics> {
    const params = date === null ? new HttpParams() : new HttpParams().set('date', date);
    return this.http.get<DailyStatistics>(this.dailyStatisticsUrl, { params });
  }
}
