import { ComponentFixture, TestBed } from '@angular/core/testing';
import { readFileSync } from 'node:fs';

import { PushControlState } from '../../../../core/models/push.model';
import { PushSubscriptionService } from '../../../../core/push/push-subscription.service';
import { TurnNearPushToggle } from './turn-near-push-toggle';

const TURN_ON_LABEL = 'Notify me when my turn is near';
const TURN_OFF_LABEL = 'Turn off';
const TOGGLE_STYLES = readFileSync(
  'src/app/features/student/student-ticket-page/turn-near-push-toggle/turn-near-push-toggle.scss',
  'utf8',
);

describe('TurnNearPushToggle', () => {
  let loadState: ReturnType<typeof vi.fn>;
  let turnOn: ReturnType<typeof vi.fn>;
  let turnOff: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    loadState = vi.fn();
    turnOn = vi.fn();
    turnOff = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: PushSubscriptionService, useValue: { loadState, turnOn, turnOff } }],
    });
  });

  async function createToggleInState(
    controlState: PushControlState,
  ): Promise<ComponentFixture<TurnNearPushToggle>> {
    loadState.mockResolvedValue(controlState);
    const fixture = TestBed.createComponent(TurnNearPushToggle);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function toggleElement(fixture: ComponentFixture<TurnNearPushToggle>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function statusText(fixture: ComponentFixture<TurnNearPushToggle>): string {
    return toggleElement(fixture).querySelector('[role="status"]')?.textContent?.trim() ?? '';
  }

  function buttonLabels(fixture: ComponentFixture<TurnNearPushToggle>): string[] {
    return Array.from(toggleElement(fixture).querySelectorAll('button')).map(
      (button) => button.textContent?.trim() ?? '',
    );
  }

  function buttonWithLabel(
    fixture: ComponentFixture<TurnNearPushToggle>,
    label: string,
  ): HTMLButtonElement {
    const matchingButton = Array.from(toggleElement(fixture).querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === label,
    );
    if (!matchingButton) {
      throw new Error(`No button labelled ${label}`);
    }
    return matchingButton;
  }

  it('render_pushOffOnServer_showsNothing', async () => {
    const fixture = await createToggleInState('hidden');

    expect(toggleElement(fixture).textContent?.trim()).toBe('');
    expect(buttonLabels(fixture)).toEqual([]);
  });

  it('render_notSupported_explainsAndHasNoButton', async () => {
    const fixture = await createToggleInState('unsupported');

    expect(statusText(fixture)).toBe('This browser cannot send alerts. Keep this page open.');
    expect(buttonLabels(fixture)).toEqual([]);
  });

  it('render_notAsked_showsTurnOnButtonOnly', async () => {
    const fixture = await createToggleInState('off');

    expect(buttonLabels(fixture)).toEqual([TURN_ON_LABEL]);
    expect(statusText(fixture)).toBe('');
  });

  it('render_subscribed_showsOnTextAndTurnOff', async () => {
    const fixture = await createToggleInState('on');

    expect(statusText(fixture)).toBe('Alerts are on for this device');
    expect(buttonLabels(fixture)).toEqual([TURN_OFF_LABEL]);
  });

  it('render_denied_explainsHowToAllowAgain', async () => {
    const fixture = await createToggleInState('denied');

    expect(statusText(fixture)).toContain('Alerts are blocked for this site.');
    expect(statusText(fixture)).toContain('set Notifications to Allow, and reload this page');
    expect(buttonLabels(fixture)).toEqual([]);
  });

  it('render_failures_showFixedTexts', async () => {
    const expectedTexts: [PushControlState, string][] = [
      ['turnOnFailed', 'Alerts could not be turned on. Try again.'],
      ['pushServiceRejected', 'This browser cannot get alerts from Dor. Keep this page open.'],
      ['turnOffFailed', 'Alerts could not be turned off. Try again.'],
    ];

    for (const [controlState, expectedText] of expectedTexts) {
      const fixture = await createToggleInState(controlState);
      expect(statusText(fixture)).toBe(expectedText);
      fixture.destroy();
    }
  });

  it('render_anyVisibleState_hasExactlyOneStatusMessage', async () => {
    const fixture = await createToggleInState('on');

    expect(toggleElement(fixture).querySelectorAll('[role="status"]')).toHaveLength(1);
  });

  it('render_onLoad_neverTurnsOn', async () => {
    await createToggleInState('off');

    expect(turnOn).not.toHaveBeenCalled();
  });

  it('turnOnClick_whileWaiting_disablesButtonAndShowsResult', async () => {
    let finishTurnOn: (controlState: PushControlState) => void = () => undefined;
    turnOn.mockReturnValue(new Promise<PushControlState>((resolve) => (finishTurnOn = resolve)));
    const fixture = await createToggleInState('off');

    buttonWithLabel(fixture, TURN_ON_LABEL).click();
    fixture.detectChanges();
    expect(statusText(fixture)).toBe('Turning on alerts…');
    expect(buttonWithLabel(fixture, TURN_ON_LABEL).disabled).toBe(true);

    finishTurnOn('on');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(turnOn).toHaveBeenCalledTimes(1);
    expect(statusText(fixture)).toBe('Alerts are on for this device');
  });

  it('turnOffClick_whenOn_callsTurnOffAndShowsButtonAgain', async () => {
    turnOff.mockResolvedValue('off');
    const fixture = await createToggleInState('on');

    buttonWithLabel(fixture, TURN_OFF_LABEL).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(turnOff).toHaveBeenCalledTimes(1);
    expect(buttonLabels(fixture)).toEqual([TURN_ON_LABEL]);
  });

  it('styles_anyRule_useDesignTokensOnly', () => {
    expect(TOGGLE_STYLES).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
