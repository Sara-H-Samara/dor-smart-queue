import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { AppIcon } from '../../../../shared/icon/app-icon';
import { ActiveTicket } from '../../../../core/models/ticket.model';
import { isolateText } from '../../../../core/translations/isolate-text';
import { NoShowCountdown } from '../../../../shared/no-show-countdown/no-show-countdown';
import { noShowCountdownTimingOf } from '../../../../shared/no-show-countdown/no-show-countdown-timing';

@Component({
  selector: 'app-ticket-card',
  imports: [AppIcon, NoShowCountdown, TranslocoPipe],
  templateUrl: './ticket-card.html',
  styleUrl: './ticket-card.scss',
})
export class TicketCard {
  readonly ticket = input.required<ActiveTicket>();
  readonly isLeaving = input(false);
  readonly leaveQueueRequested = output<void>();
  readonly newTicketRequested = output<void>();

  protected readonly isCalled = computed(() => this.ticket().status === 'CALLED');
  protected readonly isMissed = computed(() => this.ticket().status === 'NO_SHOW');
  protected readonly stateLabelKey = computed(() => {
    if (this.isMissed()) {
      return 'student.ticket.states.missed';
    }
    return this.isCalled() ? 'student.ticket.states.called' : 'student.ticket.states.waiting';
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
    counterName: isolateText(this.ticket().counterName ?? ''),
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
