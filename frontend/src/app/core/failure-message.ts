import { HttpErrorResponse } from '@angular/common/http';

export interface FailureMessage {
  key: string;
  serverText: string | null;
}

export function failureMessageForKey(key: string): FailureMessage {
  return { key, serverText: null };
}

export function serverTextOf(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }
  const body: unknown = error.error;
  if (typeof body !== 'object' || body === null || !('message' in body)) {
    return null;
  }
  return typeof body.message === 'string' && body.message.trim() !== '' ? body.message : null;
}

export function failureMessageOf(error: unknown, fallbackKey: string): FailureMessage {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return failureMessageForKey('common.errors.noConnection');
  }
  return { key: fallbackKey, serverText: serverTextOf(error) };
}
