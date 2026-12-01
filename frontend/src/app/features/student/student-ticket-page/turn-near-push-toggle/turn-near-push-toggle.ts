import { Component, computed, inject, signal } from '@angular/core';

import { PushControlState } from '../../../../core/models/push.model';
import { PushSubscriptionService } from '../../../../core/push/push-subscription.service';

const PUSH_STATE_TEXTS: Record<PushControlState, string> = {
  hidden: '',
  unsupported: 'This browser cannot send alerts. Keep this page open.',
  off: '',
  turningOn: 'Turning on alerts…',
  on: 'Alerts are on for this device',
  turningOff: 'Turning off alerts…',
  denied:
    'Alerts are blocked for this site. To allow them, open the site settings next to the address bar, ' +
    'set Notifications to Allow, and reload this page. Until then, keep this page open. ' +
    'It shows when your turn is near.',
  turnOnFailed: 'Alerts could not be turned on. Try again.',
  pushServiceRejected: 'This browser cannot get alerts from Dor. Keep this page open.',
  turnOffFailed: 'Alerts could not be turned off. Try again.',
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
  templateUrl: './turn-near-push-toggle.html',
  styleUrl: './turn-near-push-toggle.scss',
})
export class TurnNearPushToggle {
  private readonly pushSubscriptionService = inject(PushSubscriptionService);

  protected readonly controlState = signal<PushControlState>('hidden');
  protected readonly statusText = computed(() => PUSH_STATE_TEXTS[this.controlState()]);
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
