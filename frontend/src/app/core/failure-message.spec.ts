import { HttpErrorResponse } from '@angular/common/http';

import { httpErrorResponseWithMessage, httpErrorResponseWithStatus } from '../testing/http-failure';
import { failureMessageForKey, failureMessageOf, serverTextOf } from './failure-message';

describe('serverTextOf', () => {
  it('returns the message from the response body', () => {
    const noOpenCounterError = httpErrorResponseWithMessage(
      409,
      'No counter is open for Registration right now.',
    );

    expect(serverTextOf(noOpenCounterError)).toBe('No counter is open for Registration right now.');
  });

  it('returns null when the response has no body', () => {
    expect(serverTextOf(httpErrorResponseWithStatus(409))).toBeNull();
  });

  it('returns null when the body has no message', () => {
    const errorWithoutMessage = new HttpErrorResponse({ status: 409, error: { status: 409 } });

    expect(serverTextOf(errorWithoutMessage)).toBeNull();
  });

  it('returns null when the message is blank', () => {
    expect(serverTextOf(httpErrorResponseWithMessage(409, '   '))).toBeNull();
  });

  it('returns null for an error that is not an HTTP error', () => {
    expect(serverTextOf(new Error('boom'))).toBeNull();
  });

  it('returns null when the body is plain text', () => {
    const plainTextError = new HttpErrorResponse({ status: 500, error: 'plain text' });

    expect(serverTextOf(plainTextError)).toBeNull();
  });

  it('returns null when the message is not a string', () => {
    const numberMessageError = new HttpErrorResponse({ status: 400, error: { message: 42 } });

    expect(serverTextOf(numberMessageError)).toBeNull();
  });
});

describe('failureMessageForKey', () => {
  it('returns the key without a server text', () => {
    expect(failureMessageForKey('common.errors.generic')).toEqual({
      key: 'common.errors.generic',
      serverText: null,
    });
  });
});

describe('failureMessageOf', () => {
  it('returns the no connection key when the server could not be reached', () => {
    expect(failureMessageOf(httpErrorResponseWithStatus(0), 'staff.errors.action')).toEqual({
      key: 'common.errors.noConnection',
      serverText: null,
    });
  });

  it('returns the fallback key with the server text when the body has a message', () => {
    const conflictError = httpErrorResponseWithMessage(409, 'This name already exists.');

    expect(failureMessageOf(conflictError, 'staff.errors.action')).toEqual({
      key: 'staff.errors.action',
      serverText: 'This name already exists.',
    });
  });

  it('returns the fallback key without a server text when the body has no message', () => {
    expect(failureMessageOf(httpErrorResponseWithStatus(500), 'staff.errors.action')).toEqual({
      key: 'staff.errors.action',
      serverText: null,
    });
  });

  it('returns the fallback key for an error that is not an HTTP error', () => {
    expect(failureMessageOf(new Error('boom'), 'staff.errors.action')).toEqual({
      key: 'staff.errors.action',
      serverText: null,
    });
  });
});
