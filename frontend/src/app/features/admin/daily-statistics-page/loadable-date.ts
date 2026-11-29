export const EARLIEST_LOADABLE_DATE = '1900-01-01';

const COMPLETE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isLoadableDate(date: string, latestDate: string | null): boolean {
  return (
    COMPLETE_DATE_PATTERN.test(date) &&
    date >= EARLIEST_LOADABLE_DATE &&
    (latestDate === null || date <= latestDate)
  );
}
