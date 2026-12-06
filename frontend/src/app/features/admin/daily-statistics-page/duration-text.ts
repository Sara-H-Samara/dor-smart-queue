export const NO_DURATION_TEXT = '—';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export interface DurationText {
  key: string;
  parameters: Record<string, number>;
}

export function durationTextOf(seconds: number | null): DurationText | null {
  if (seconds === null) {
    return null;
  }
  if (seconds < SECONDS_PER_MINUTE) {
    return { key: 'admin.statistics.duration.seconds', parameters: { value: seconds } };
  }
  const totalMinutes = Math.round(seconds / SECONDS_PER_MINUTE);
  if (totalMinutes < MINUTES_PER_HOUR) {
    return { key: 'admin.statistics.duration.minutes', parameters: { value: totalMinutes } };
  }
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const remainingMinutes = totalMinutes % MINUTES_PER_HOUR;
  return remainingMinutes === 0
    ? { key: 'admin.statistics.duration.hours', parameters: { value: hours } }
    : {
        key: 'admin.statistics.duration.hoursAndMinutes',
        parameters: { hours, minutes: remainingMinutes },
      };
}
