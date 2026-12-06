import { HttpErrorResponse } from '@angular/common/http';

import { FailureMessage, failureMessageForKey } from '../../../../core/failure-message';

export const NO_ACTIVE_SERVICE_FAILURE = failureMessageForKey(
  'admin.catalog.errors.noActiveService',
);

export function httpStatusOf(err: unknown): number {
  return err instanceof HttpErrorResponse ? err.status : 0;
}

export function counterFailureMessageOf(err: unknown): FailureMessage {
  switch (httpStatusOf(err)) {
    case 404:
      return failureMessageForKey('admin.catalog.errors.counterNotFound');
    case 400:
      return failureMessageForKey('admin.catalog.errors.counterInvalid');
    default:
      return catalogFailureMessageOf(err);
  }
}

export function catalogFailureMessageOf(err: unknown): FailureMessage {
  switch (httpStatusOf(err)) {
    case 409:
      return failureMessageForKey('admin.catalog.errors.duplicateName');
    case 404:
      return failureMessageForKey('admin.catalog.errors.notFound');
    case 400:
      return failureMessageForKey('admin.catalog.errors.invalidName');
    default:
      return failureMessageForKey('common.errors.generic');
  }
}

export function findDuplicateCodeMessage(err: unknown, supportsCode: boolean): string | null {
  if (!supportsCode || !(err instanceof HttpErrorResponse) || err.status !== 409) {
    return null;
  }
  const body = err.error as { message?: unknown } | string | null;
  const message = typeof body === 'string' ? body : body?.message;
  return typeof message === 'string' && /\bcode\b/i.test(message) && /already used/i.test(message)
    ? message
    : null;
}
