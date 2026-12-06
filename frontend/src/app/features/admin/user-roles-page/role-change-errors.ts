import { HttpErrorResponse } from '@angular/common/http';

import { isHttpStatus } from '../../../core/api-failure';
import {
  FailureMessage,
  failureMessageForKey,
  failureMessageOf,
} from '../../../core/failure-message';

export function userListFailureMessageOf(error: unknown): FailureMessage {
  return failureMessageForKey(
    isHttpStatus(error, 0) ? 'common.errors.noConnection' : 'admin.users.errors.listFailed',
  );
}

export function roleChangeFailureMessageOf(error: unknown): FailureMessage {
  if (!(error instanceof HttpErrorResponse)) {
    return failureMessageForKey('common.errors.generic');
  }
  switch (error.status) {
    case 0:
      return failureMessageForKey('common.errors.noConnection');
    case 400:
      return failureMessageForKey('admin.users.errors.invalidRole');
    case 403:
      return failureMessageForKey('common.errors.accessDenied');
    case 404:
      return failureMessageForKey('admin.users.errors.notFound');
    case 409:
      return failureMessageOf(error, 'admin.users.errors.conflictFallback');
    default:
      return failureMessageForKey('common.errors.generic');
  }
}
