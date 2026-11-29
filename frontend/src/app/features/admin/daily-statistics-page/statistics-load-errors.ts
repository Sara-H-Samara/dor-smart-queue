import { HttpErrorResponse } from '@angular/common/http';

import {
  ACCESS_DENIED_MESSAGE,
  NO_CONNECTION_MESSAGE,
  serverMessageOf,
} from '../../../core/api-failure';

export const INVALID_DATE_FALLBACK_MESSAGE = 'This date cannot be shown. Choose another date.';
export const STATISTICS_LOAD_FAILED_MESSAGE = 'Could not load the statistics.';

export function statisticsLoadErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return STATISTICS_LOAD_FAILED_MESSAGE;
  }
  switch (error.status) {
    case 0:
      return NO_CONNECTION_MESSAGE;
    case 400:
      return serverMessageOf(error, INVALID_DATE_FALLBACK_MESSAGE);
    case 403:
      return ACCESS_DENIED_MESSAGE;
    default:
      return STATISTICS_LOAD_FAILED_MESSAGE;
  }
}
