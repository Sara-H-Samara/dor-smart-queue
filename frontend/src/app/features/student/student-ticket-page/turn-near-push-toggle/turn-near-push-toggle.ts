import { Component, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { PushControlState } from '../../../../core/models/push.model';
import { PushSubscriptionService } from '../../../../core/push/push-subscription.service';

const PUSH_STATE_TEXT_KEYS: Record<PushControlState, string | null> = {
  hidden: null,
  unsupported: 'student.alerts.unsupported',
  off: null,
  turningOn: 'student.alerts.turningOn',
  on: 'student.alerts.on',
  turningOff: 'student.alerts.turningOff',
  denied: 'student.alerts.denied',
  turnOnFailed: 'student.alerts.turnOnFailed',
  pushServiceRejected: 'student.alerts.pushServiceRejected',
  turnOffFailed: 'student.alerts.turnOffFailed',
};

const STATES_WITH_TURN_ON_BUTTON: readonly PushControlState[] = [
  'off',
  'turningOn',
  'turnOnFailed',
];
const STATES_WITH_TURN_OFF_BUTTON: readonly PushControlState[] = [
  'on',
  'turningOff',
  'turnOffFailed',
];

@Component({
  selector: 'app-turn-near-push-toggle',
  imports: [TranslocoPipe],
  templateUrl: './turn-near-push-toggle.html',
  styleUrl: './turn-near-push-toggle.scss',
})
export class TurnNearPushToggle {
  private readonly pushSubscriptionService = inject(PushSubscriptionService);

  protected readonly controlState = signal<PushControlState>('hidden');
  protected readonly statusTextKey = computed(() => PUSH_STATE_TEXT_KEYS[this.controlState()]);
  protected readonly showsTurnOnButton = computed(() =>
    STATES_WITH_TURN_ON_BUTTON.includes(this.controlState()),
  );
  protected readonly showsTurnOffButton = computed(() =>
    STATES_WITH_TURN_OFF_BUTTON.includes(this.controlState()),
  );
  protected readonly isBusy = computed(
    () => this.controlState() === 'turningOn' || this.controlState() === 'turningOff',
  );

  constructor() {
    void this.loadControlState();
  }

  protected async turnOn(): Promise<void> {
    this.controlState.set('turningOn');
    this.controlState.set(await this.pushSubscriptionService.turnOn());
  }

  protected async turnOff(): Promise<void> {
    this.controlState.set('turningOff');
    this.controlState.set(await this.pushSubscriptionService.turnOff());
  }

  private async loadControlState(): Promise<void> {
    this.controlState.set(await this.pushSubscriptionService.loadState());
  }
}
