import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, Observable, catchError, ignoreElements, merge, switchMap, tap } from 'rxjs';

import { LiveUpdateService } from '../../../core/live-updates/live-update.service';
import { isLanguageCode } from '../../../core/models/language.model';
import { WaitingRoom } from '../../../core/models/waiting-room.model';
import { LanguageService } from '../../../core/services/language.service';
import { WaitingRoomService } from '../../../core/services/waiting-room.service';
import { CounterTile } from './counter-tile/counter-tile';
import { NextTicketList } from './next-ticket-list/next-ticket-list';
import { WaitingScreenHeader } from './waiting-screen-header/waiting-screen-header';

type WaitingScreenState = 'loading' | 'ready' | 'failed';

@Component({
  selector: 'app-waiting-screen-page',
  imports: [WaitingScreenHeader, CounterTile, NextTicketList, TranslocoPipe],
  templateUrl: './waiting-screen-page.html',
  styleUrl: './waiting-screen-page.scss',
})
export class WaitingScreenPage {
  private readonly destroyRef = inject(DestroyRef);
  private readonly waitingRoomService = inject(WaitingRoomService);
  private readonly liveUpdateService = inject(LiveUpdateService);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly languageService = inject(LanguageService);

  protected readonly screenState = signal<WaitingScreenState>('loading');
  protected readonly waitingRoom = signal<WaitingRoom | null>(null);

  constructor() {
    this.chooseLanguageFromAddress();
    this.loadAfterStreamIsReadyAndRefreshOnLiveUpdates();
  }

  private chooseLanguageFromAddress(): void {
    const requestedLanguage = this.activatedRoute.snapshot.queryParamMap.get('lang');
    if (isLanguageCode(requestedLanguage)) {
      void this.languageService.chooseLanguage(requestedLanguage);
    }
  }

  private loadAfterStreamIsReadyAndRefreshOnLiveUpdates(): void {
    const liveUpdateWatch = this.liveUpdateService.watch('public', this.destroyRef);
    merge(liveUpdateWatch.firstLoadRequest, liveUpdateWatch.refreshRequests)
      .pipe(
        switchMap(() => this.refreshWaitingRoom()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private refreshWaitingRoom(): Observable<void> {
    return this.waitingRoomService.fetchWaitingRoom().pipe(
      tap({
        next: (waitingRoom) => {
          this.waitingRoom.set(waitingRoom);
          this.screenState.set('ready');
        },
        error: () => {
          if (this.screenState() !== 'ready') {
            this.screenState.set('failed');
          }
        },
      }),
      catchError(() => EMPTY),
      ignoreElements(),
    );
  }
}
