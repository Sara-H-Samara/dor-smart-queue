import { Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { AppIcon } from '../../../../shared/icon/app-icon';
import { ActiveTicket } from '../../../../core/models/ticket.model';
import { LanguageService } from '../../../../core/services/language.service';
import { catalogDisplayName } from '../../../../core/translations/catalog-display-name';
import { CatalogDisplayNamePipe } from '../../../../core/translations/catalog-display-name.pipe';
import { isolateText } from '../../../../core/translations/isolate-text';
import { NoShowCountdown } from '../../../../shared/no-show-countdown/no-show-countdown';
import { noShowCountdownTimingOf } from '../../../../shared/no-show-countdown/no-show-countdown-timing';

@Component({
  selector: 'app-ticket-card',
  imports: [AppIcon, CatalogDisplayNamePipe, NoShowCountdown, TranslocoPipe],
  templateUrl: './ticket-card.html',
  styleUrl: './ticket-card.scss',
})
export class TicketCard {
  private readonly languageService = inject(LanguageService);

  readonly ticket = input.required<ActiveTicket>();
  readonly isLeaving = input(false);
  readonly leaveQueueRequested = output<void>();
  readonly newTicketRequested = output<void>();

  protected readonly isCalled = computed(() => this.ticket().status === 'CALLED');
  protected readonly isMissed = computed(() => this.ticket().status === 'NO_SHOW');
  protected readonly stateLabelKey = computed(() => {
    if (this.isMissed()) {
      return 'common.ticket.states.missed';
    }
    return this.isCalled() ? 'common.ticket.states.called' : 'common.ticket.states.waiting';
  });
  protected readonly hasNoOpenCounter = computed(
    () => this.ticket().status === 'WAITING' && !this.ticket().hasOpenCounter,
  );

  protected readonly ticketLabelParameters = computed(() => ({
    ticketCode: isolateText(this.ticket().ticketCode),
  }));

  protected readonly calledHeadingKey = computed(() =>
    this.ticket().counterName ? 'student.ticket.yourTurnAtCounter' : 'student.ticket.yourTurn',
  );
  protected readonly calledHeadingParameters = computed(() => ({
    counterName: isolateText(
      catalogDisplayName(this.ticket().counterName ?? '', this.languageService.activeLanguage()),
    ),
  }));

  protected readonly noShowCountdownTiming = computed(() => noShowCountdownTimingOf(this.ticket()));

  protected readonly peopleAheadCount = computed(() => this.ticket().peopleAhead);

  protected readonly showsTurnNearNotice = computed(
    () => this.ticket().status === 'WAITING' && this.ticket().turnIsNear,
  );

  protected readonly alertPromiseCount = computed<number | null>(() =>
    this.ticket().turnIsNear ? null : this.ticket().alertAtPeopleAhead,
  );

  protected readonly estimatedWaitMinutes = computed(() => this.ticket().estimatedWaitMinutes);
}
