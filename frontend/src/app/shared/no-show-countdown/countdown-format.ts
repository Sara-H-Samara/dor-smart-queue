export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secondsOfMinute = seconds % 60;
  return `${minutes}:${String(secondsOfMinute).padStart(2, '0')}`;
}
