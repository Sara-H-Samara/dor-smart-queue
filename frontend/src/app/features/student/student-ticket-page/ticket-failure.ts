import { HttpErrorResponse } from '@angular/common/http';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;

export function isNoActiveTicket(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === NOT_FOUND_STATUS;
}

export function isConflict(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === CONFLICT_STATUS;
}

export function messageKeyForTicketFailure(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'common.errors.noConnection';
  }
  return 'common.errors.generic';
}
