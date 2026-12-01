import { Injectable } from '@angular/core';

const PUSH_SAVED_STORAGE_KEY = 'dor_push_saved';

interface PushSavedRecord {
  day: string;
  account: string;
}

@Injectable({ providedIn: 'root' })
export class PushSavedDayStorage {
  isSavedTodayBy(accountHash: string, now: Date = new Date()): boolean {
    const savedRecord = this.readRecord();
    return savedRecord?.account === accountHash && savedRecord.day === dayTextOf(now);
  }

  wasSavedBy(accountHash: string): boolean {
    return this.readRecord()?.account === accountHash;
  }

  rememberSavedToday(accountHash: string, now: Date = new Date()): void {
    const savedRecord: PushSavedRecord = { day: dayTextOf(now), account: accountHash };
    try {
      localStorage.setItem(PUSH_SAVED_STORAGE_KEY, JSON.stringify(savedRecord));
    } catch {
      return;
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(PUSH_SAVED_STORAGE_KEY);
    } catch {
      return;
    }
  }

  private readRecord(): PushSavedRecord | null {
    try {
      const storedText = localStorage.getItem(PUSH_SAVED_STORAGE_KEY);
      if (storedText === null) {
        return null;
      }
      const parsedRecord: unknown = JSON.parse(storedText);
      if (typeof parsedRecord !== 'object' || parsedRecord === null) {
        return null;
      }
      const { day, account } = parsedRecord as Record<string, unknown>;
      return typeof day === 'string' && typeof account === 'string' ? { day, account } : null;
    } catch {
      return null;
    }
  }
}

function dayTextOf(moment: Date): string {
  const month = String(moment.getMonth() + 1).padStart(2, '0');
  const dayOfMonth = String(moment.getDate()).padStart(2, '0');
  return `${moment.getFullYear()}-${month}-${dayOfMonth}`;
}
