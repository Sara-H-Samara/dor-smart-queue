export interface DailyStatistics {
  date: string;
  servedCount: number;
  noShowCount: number;
  cancelledCount: number;
  averageWaitSeconds: number | null;
}
