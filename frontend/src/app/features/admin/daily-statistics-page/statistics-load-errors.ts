import { HttpErrorResponse } from '@angular/common/http';

import {
  FailureMessage,
  failureMessageForKey,
  failureMessageOf,
} from '../../../core/failure-message';

const LOAD_FAILED_KEY = 'admin.statistics.errors.loadFailed';

export function statisticsLoadFailureMessageOf(error: unknown): FailureMessage {
  if (!(error instanceof HttpErrorResponse)) {
    return failureMessageForKey(LOAD_FAILED_KEY);
  }
  switch (error.status) {
    case 0:
      return failureMessageForKey('common.errors.noConnection');
    case 400:
      return failureMessageOf(error, 'admin.statistics.errors.invalidDate');
    case 403:
      return failureMessageForKey('common.errors.accessDenied');
    default:
      return failureMessageForKey(LOAD_FAILED_KEY);
  }
}
