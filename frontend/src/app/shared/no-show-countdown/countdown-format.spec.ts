import { formatCountdown } from './countdown-format';

describe('formatCountdown', () => {
  it('formats 83 seconds as 1:23', () => {
    expect(formatCountdown(83)).toBe('1:23');
  });

  it('formats 5 seconds as 0:05', () => {
    expect(formatCountdown(5)).toBe('0:05');
  });

  it('formats 120 seconds as 2:00', () => {
    expect(formatCountdown(120)).toBe('2:00');
  });

  it('formats 0 seconds as 0:00', () => {
    expect(formatCountdown(0)).toBe('0:00');
  });
});
