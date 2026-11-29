import { NO_DURATION_TEXT, formatDurationText } from './duration-text';

describe('formatDurationText', () => {
  it('shows seconds under one minute', () => {
    expect(formatDurationText(0)).toBe('0 s');
    expect(formatDurationText(59)).toBe('59 s');
  });

  it('rounds to whole minutes under one hour', () => {
    expect(formatDurationText(60)).toBe('1 min');
    expect(formatDurationText(89)).toBe('1 min');
    expect(formatDurationText(90)).toBe('2 min');
    expect(formatDurationText(3569)).toBe('59 min');
  });

  it('shows hours and minutes from one hour', () => {
    expect(formatDurationText(3570)).toBe('1 h');
    expect(formatDurationText(3600)).toBe('1 h');
    expect(formatDurationText(5400)).toBe('1 h 30 min');
  });

  it('returns a dash for null', () => {
    expect(formatDurationText(null)).toBe(NO_DURATION_TEXT);
    expect(NO_DURATION_TEXT).toBe('—');
  });
});
