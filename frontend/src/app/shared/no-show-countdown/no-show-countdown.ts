import { Component, computed, effect, input, signal } from '@angular/core';

import { AppIcon } from '../icon/app-icon';
import { formatCountdown } from './countdown-format';

export type CountdownAudience = 'staff' | 'student';
export type CountdownPhase = 'counting' | 'ending' | 'expired';

export const ENDING_SECONDS = 15;
export const ANNOUNCEMENT_SECONDS = 30;
const TICK_MILLISECONDS = 250;

const COUNTDOWN_TEXTS: Record<
  CountdownAudience,
  { counting: string; expired: string; announcement: string }
> = {
  staff: {
    counting: 'No-show in',
    expired: 'Marking as no-show…',
    announcement: 'Less than 30 seconds left before no-show.',
  },
  student: {
    counting: 'Please arrive within',
    expired: 'Your time is up',
    announcement: 'Less than 30 seconds left. Please go to your counter.',
  },
};

@Component({
  selector: 'app-no-show-countdown',
  imports: [AppIcon],
  templateUrl: './no-show-countdown.html',
  styleUrl: './no-show-countdown.scss',
  host: {
    '[class.for-staff]': "audience() === 'staff'",
    '[class.for-student]': "audience() === 'student'",
    '[class.is-ending]': "phase() === 'ending'",
    '[class.is-expired]': "phase() === 'expired'",
  },
})
export class NoShowCountdown {
  readonly noShowDeadline = input.required<number>();
  readonly timeoutSeconds = input.required<number>();
  readonly audience = input.required<CountdownAudience>();

  private readonly currentTime = signal(Date.now());

  protected readonly remainingSeconds = computed(() =>
    Math.max(0, Math.ceil((this.noShowDeadline() - this.currentTime()) / 1000)),
  );

  protected readonly phase = computed<CountdownPhase>(() => {
    const remainingSeconds = this.remainingSeconds();
    if (remainingSeconds === 0) {
      return 'expired';
    }
    return remainingSeconds <= ENDING_SECONDS ? 'ending' : 'counting';
  });

  protected readonly texts = computed(() => COUNTDOWN_TEXTS[this.audience()]);
  protected readonly remainingTimeText = computed(() => formatCountdown(this.remainingSeconds()));
  protected readonly remainingFraction = computed(() =>
    Math.min(1, this.remainingSeconds() / this.timeoutSeconds()),
  );
  protected readonly announcementText = computed(() =>
    this.remainingSeconds() <= ANNOUNCEMENT_SECONDS ? this.texts().announcement : '',
  );

  constructor() {
    effect((onCleanup) => {
      const noShowDeadline = this.noShowDeadline();
      this.currentTime.set(Date.now());
      if (Date.now() >= noShowDeadline) {
        return;
      }
      const tickTimer = setInterval(() => {
        const now = Date.now();
        this.currentTime.set(now);
        if (now >= noShowDeadline) {
          clearInterval(tickTimer);
        }
      }, TICK_MILLISECONDS);
      onCleanup(() => clearInterval(tickTimer));
    });
  }
}
