import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CountdownAudience, NoShowCountdown } from './no-show-countdown';

describe('NoShowCountdown', () => {
  const startTime = new Date('2026-11-30T09:30:00Z').getTime();
  let fixture: ComponentFixture<NoShowCountdown>;
  let hostElement: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
  });

  afterEach(() => vi.useRealTimers());

  function renderCountdown(
    millisecondsUntilNoShow: number,
    audience: CountdownAudience = 'staff',
  ): void {
    fixture = TestBed.createComponent(NoShowCountdown);
    fixture.componentRef.setInput('noShowDeadline', startTime + millisecondsUntilNoShow);
    fixture.componentRef.setInput('timeoutSeconds', 120);
    fixture.componentRef.setInput('audience', audience);
    fixture.detectChanges();
    hostElement = fixture.nativeElement as HTMLElement;
  }

  function waitMilliseconds(milliseconds: number): void {
    vi.advanceTimersByTime(milliseconds);
    fixture.detectChanges();
  }

  function timerText(): string {
    return (hostElement.querySelector('[role="timer"]')?.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function announcementText(): string {
    return hostElement.querySelector('[role="status"]')?.textContent?.trim() ?? '';
  }

  it('shows the remaining time as minutes and seconds', () => {
    renderCountdown(83_000);

    expect(timerText()).toBe('No-show in 1:23');
  });

  it('shows the clock icon and no emoji', () => {
    renderCountdown(83_000);

    expect(hostElement.querySelector('[role="timer"] app-icon')).not.toBeNull();
    expect(hostElement.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('counts down one second per second', () => {
    renderCountdown(83_000);

    waitMilliseconds(1_000);
    expect(timerText()).toBe('No-show in 1:22');

    waitMilliseconds(1_000);
    expect(timerText()).toBe('No-show in 1:21');
  });

  it('changes the page once per second although the timer ticks four times a second', () => {
    renderCountdown(83_000);
    const pageChanges = new MutationObserver(() => undefined);
    pageChanges.observe(hostElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });

    waitMilliseconds(250);
    waitMilliseconds(250);
    waitMilliseconds(250);
    const changesInFirstThreeTicks = pageChanges.takeRecords().length;
    waitMilliseconds(250);
    const changesAtFullSecond = pageChanges.takeRecords().length;
    pageChanges.disconnect();

    expect(changesInFirstThreeTicks).toBe(0);
    expect(changesAtFullSecond).toBeGreaterThan(0);
    expect(timerText()).toBe('No-show in 1:22');
  });

  it('rounds the remaining time up so 0:00 shows only at the deadline', () => {
    renderCountdown(1_500);
    expect(timerText()).toBe('No-show in 0:02');

    waitMilliseconds(1_000);

    expect(timerText()).toBe('No-show in 0:01');
  });

  it('shows the right time after the timer was held back', () => {
    renderCountdown(83_000);

    vi.setSystemTime(startTime + 10_000);
    waitMilliseconds(250);

    expect(timerText()).toBe('No-show in 1:13');
  });

  it('marks the last 15 seconds as ending', () => {
    renderCountdown(16_000);
    expect(hostElement.classList).not.toContain('is-ending');

    waitMilliseconds(1_000);

    expect(timerText()).toBe('No-show in 0:15');
    expect(hostElement.classList).toContain('is-ending');
  });

  it('shows the expired text and no negative number when the first tick comes after the deadline', () => {
    renderCountdown(2_000);

    vi.setSystemTime(startTime + 5_000);
    waitMilliseconds(250);

    expect(timerText()).toBe('Marking as no-show…');
    expect(timerText()).not.toMatch(/\d/);
    expect(hostElement.classList).toContain('is-expired');
    expect(hostElement.classList).not.toContain('is-ending');
  });

  it('shows the student texts while counting and after the deadline', () => {
    renderCountdown(83_000, 'student');
    expect(timerText()).toBe('Please arrive within 1:23');

    waitMilliseconds(84_000);

    expect(timerText()).toBe('Your time is up');
  });

  it('stops the interval when the time is up', () => {
    renderCountdown(1_000);
    expect(vi.getTimerCount()).toBe(1);

    waitMilliseconds(1_000);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts no interval when the deadline has already passed', () => {
    renderCountdown(0);

    expect(vi.getTimerCount()).toBe(0);
    expect(timerText()).toBe('Marking as no-show…');
  });

  it('clears the interval when it is destroyed', () => {
    renderCountdown(83_000);
    expect(vi.getTimerCount()).toBe(1);

    fixture.destroy();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('restarts with a new deadline', () => {
    renderCountdown(1_000);
    waitMilliseconds(2_000);
    expect(timerText()).toBe('Marking as no-show…');

    fixture.componentRef.setInput('noShowDeadline', Date.now() + 60_000);
    fixture.detectChanges();

    expect(timerText()).toBe('No-show in 1:00');
    expect(vi.getTimerCount()).toBe(1);
    waitMilliseconds(1_000);
    expect(timerText()).toBe('No-show in 0:59');
  });

  it('announces once when 30 seconds are left', () => {
    renderCountdown(32_000);
    expect(announcementText()).toBe('');

    waitMilliseconds(1_000);
    expect(announcementText()).toBe('');

    waitMilliseconds(1_000);
    expect(announcementText()).toBe('Less than 30 seconds left before no-show.');

    waitMilliseconds(5_000);
    expect(announcementText()).toBe('Less than 30 seconds left before no-show.');
  });

  it('announces the student text when 30 seconds are left', () => {
    renderCountdown(30_000, 'student');

    expect(announcementText()).toBe('Less than 30 seconds left. Please go to your counter.');
  });

  it('keeps the ticking number out of live regions', () => {
    renderCountdown(20_000);

    const timerElement = hostElement.querySelector('[role="timer"]');
    expect(timerElement?.hasAttribute('aria-live')).toBe(false);
    expect(timerElement?.closest('[role="status"], [aria-live]')).toBeNull();
    expect(announcementText()).not.toMatch(/\d:\d\d/);
  });

  it('hides the bar from screen readers and scales it to the remaining part of the timeout', () => {
    renderCountdown(60_000);

    const barElement = hostElement.querySelector('.countdown-bar');
    const fillElement = hostElement.querySelector<HTMLElement>('.countdown-bar-fill');
    expect(barElement?.getAttribute('aria-hidden')).toBe('true');
    expect(fillElement?.style.transform).toBe('scaleX(0.5)');

    waitMilliseconds(30_000);

    expect(fillElement?.style.transform).toBe('scaleX(0.25)');
  });
});
