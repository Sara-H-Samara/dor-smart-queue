import { NO_DURATION_TEXT, durationTextOf } from './duration-text';

describe('durationTextOf', () => {
  it.each([0, 59])('uses the seconds key under one minute: %i', (seconds) => {
    expect(durationTextOf(seconds)).toEqual({
      key: 'admin.statistics.duration.seconds',
      parameters: { value: seconds },
    });
  });

  it.each([
    [60, 1],
    [89, 1],
    [90, 2],
    [3569, 59],
  ])('rounds %i seconds to %i whole minutes under one hour', (seconds, minutes) => {
    expect(durationTextOf(seconds)).toEqual({
      key: 'admin.statistics.duration.minutes',
      parameters: { value: minutes },
    });
  });

  it.each([
    [3570, 1],
    [3600, 1],
  ])('uses the hours key when %i seconds make whole hours: %i', (seconds, hours) => {
    expect(durationTextOf(seconds)).toEqual({
      key: 'admin.statistics.duration.hours',
      parameters: { value: hours },
    });
  });

  it('uses the hours and minutes key from one hour with minutes left', () => {
    expect(durationTextOf(5400)).toEqual({
      key: 'admin.statistics.duration.hoursAndMinutes',
      parameters: { hours: 1, minutes: 30 },
    });
  });

  it('returns null for null', () => {
    expect(durationTextOf(null)).toBeNull();
  });

  it('keeps a dash as the text for no duration', () => {
    expect(NO_DURATION_TEXT).toBe('—');
  });
});
