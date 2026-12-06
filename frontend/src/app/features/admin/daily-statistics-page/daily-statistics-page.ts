import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, Subject, catchError, filter, map, switchMap } from 'rxjs';

import { UNAUTHORIZED_STATUS, isHttpStatus } from '../../../core/api-failure';
import { FailureMessage } from '../../../core/failure-message';
import { DailyStatistics } from '../../../core/models/daily-statistics.model';
import { AuthService } from '../../../core/services/auth.service';
import { DailyStatisticsService } from '../../../core/services/daily-statistics.service';
import { IsolateTextPipe } from '../../../core/translations/isolate-text.pipe';
import { PageHeader } from '../../../shared/page-header/page-header';
import { NO_DURATION_TEXT, durationTextOf } from './duration-text';
import { isLoadableDate } from './loadable-date';
import { statisticsLoadFailureMessageOf } from './statistics-load-errors';

@Component({
  selector: 'app-daily-statistics-page',
  imports: [DatePipe, IsolateTextPipe, PageHeader, ReactiveFormsModule, RouterLink, TranslocoPipe],
  templateUrl: './daily-statistics-page.html',
  styleUrl: './daily-statistics-page.scss',
})
export class DailyStatisticsPage {
  private readonly dailyStatisticsService = inject(DailyStatisticsService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadRequests = new Subject<string | null>();
  private lastRequestedDate: string | null = null;

  protected readonly dateControl = new FormControl('', { nonNullable: true });
  protected readonly statistics = signal<DailyStatistics | null>(null);
  protected readonly serverToday = signal<string | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly loadErrorMessage = signal<FailureMessage | null>(null);
  protected readonly noDurationText = NO_DURATION_TEXT;

  protected readonly averageWait = computed(() =>
    durationTextOf(this.statistics()?.averageWaitSeconds ?? null),
  );
  protected readonly isUpdating = computed(() => this.isLoading() && this.statistics() !== null);
  protected readonly dayHasNoTickets = computed(() => {
    const statistics = this.statistics();
    return (
      statistics !== null &&
      statistics.servedCount === 0 &&
      statistics.noShowCount === 0 &&
      statistics.cancelledCount === 0 &&
      statistics.averageWaitSeconds === null
    );
  });

  constructor() {
    this.loadStatisticsOnRequest();
    this.loadChosenDate();
    this.requestLoad(null);
  }

  protected showToday(): void {
    this.requestLoad(null);
  }

  protected retryLoading(): void {
    this.requestLoad(this.lastRequestedDate);
  }

  protected signOut(): void {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }

  private loadStatisticsOnRequest(): void {
    this.loadRequests
      .pipe(
        switchMap((requestedDate) => {
          this.isLoading.set(true);
          this.loadErrorMessage.set(null);
          return this.dailyStatisticsService.loadDailyStatistics(requestedDate).pipe(
            map((statistics) => ({ requestedDate, statistics })),
            catchError((error: unknown) => {
              this.showLoadError(error);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ requestedDate, statistics }) =>
        this.showLoadedStatistics(requestedDate, statistics),
      );
  }

  private loadChosenDate(): void {
    this.dateControl.valueChanges
      .pipe(
        filter((chosenDate) => isLoadableDate(chosenDate, this.serverToday())),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((chosenDate) => this.requestLoad(chosenDate));
  }

  private requestLoad(requestedDate: string | null): void {
    this.lastRequestedDate = requestedDate;
    this.loadRequests.next(requestedDate);
  }

  private showLoadedStatistics(requestedDate: string | null, statistics: DailyStatistics): void {
    if (requestedDate === null) {
      this.serverToday.set(statistics.date);
    }
    this.dateControl.setValue(statistics.date, { emitEvent: false });
    this.statistics.set(statistics);
    this.isLoading.set(false);
  }

  private showLoadError(error: unknown): void {
    this.isLoading.set(false);
    if (!isHttpStatus(error, UNAUTHORIZED_STATUS)) {
      this.loadErrorMessage.set(statisticsLoadFailureMessageOf(error));
    }
  }
}
