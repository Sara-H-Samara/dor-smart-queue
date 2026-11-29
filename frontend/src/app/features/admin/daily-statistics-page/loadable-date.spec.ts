import { EARLIEST_LOADABLE_DATE, isLoadableDate } from './loadable-date';

const SERVER_TODAY = '2026-11-29';

describe('isLoadableDate', () => {
  it('rejects a year that is still being typed', () => {
    expect(isLoadableDate('0002-11-20', SERVER_TODAY)).toBe(false);
    expect(isLoadableDate('0020-11-20', SERVER_TODAY)).toBe(false);
    expect(isLoadableDate('0202-11-20', SERVER_TODAY)).toBe(false);
  });

  it('accepts the earliest loadable date', () => {
    expect(isLoadableDate(EARLIEST_LOADABLE_DATE, SERVER_TODAY)).toBe(true);
  });

  it('rejects the day before the earliest loadable date', () => {
    expect(isLoadableDate('1899-12-31', SERVER_TODAY)).toBe(false);
  });

  it('accepts the server today', () => {
    expect(isLoadableDate(SERVER_TODAY, SERVER_TODAY)).toBe(true);
  });

  it('rejects the day after the server today', () => {
    expect(isLoadableDate('2026-11-30', SERVER_TODAY)).toBe(false);
  });

  it('accepts a later date while the server today is still unknown', () => {
    expect(isLoadableDate('2026-11-30', null)).toBe(true);
  });

  it('rejects an empty value', () => {
    expect(isLoadableDate('', SERVER_TODAY)).toBe(false);
  });
});
