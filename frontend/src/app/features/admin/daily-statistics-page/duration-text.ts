export const NO_DURATION_TEXT = '—';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export function formatDurationText(seconds: number | null): string {
  if (seconds === null) {
    return NO_DURATION_TEXT;
  }
  if (seconds < SECONDS_PER_MINUTE) {
    return `${seconds} s`;
  }
  const totalMinutes = Math.round(seconds / SECONDS_PER_MINUTE);
  if (totalMinutes < MINUTES_PER_HOUR) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const remainingMinutes = totalMinutes % MINUTES_PER_HOUR;
  return remainingMinutes === 0 ? `${hours} h` : `${hours} h ${remainingMinutes} min`;
}
