import {
  httpErrorResponseWithMessage,
  httpErrorResponseWithStatus,
} from '../../../testing/http-failure';
import { statisticsLoadFailureMessageOf } from './statistics-load-errors';

describe('statisticsLoadFailureMessageOf', () => {
  it('returns the invalid date key with the server text when the date is not valid', () => {
    const badDate = httpErrorResponseWithMessage(400, 'The date cannot be in the future.');

    expect(statisticsLoadFailureMessageOf(badDate)).toEqual({
      key: 'admin.statistics.errors.invalidDate',
      serverText: 'The date cannot be in the future.',
    });
  });

  it('returns the invalid date key without a server text for a bad request without a message', () => {
    expect(statisticsLoadFailureMessageOf(httpErrorResponseWithStatus(400))).toEqual({
      key: 'admin.statistics.errors.invalidDate',
      serverText: null,
    });
  });

  it('returns the access denied key when access is forbidden', () => {
    expect(statisticsLoadFailureMessageOf(httpErrorResponseWithStatus(403)).key).toBe(
      'common.errors.accessDenied',
    );
  });

  it('returns the no connection key when the server cannot be reached', () => {
    expect(statisticsLoadFailureMessageOf(httpErrorResponseWithStatus(0)).key).toBe(
      'common.errors.noConnection',
    );
  });

  it('does not use the server message for a status other than bad request', () => {
    const serverError = httpErrorResponseWithMessage(
      500,
      'Something went wrong. Please try again.',
    );

    expect(statisticsLoadFailureMessageOf(serverError)).toEqual({
      key: 'admin.statistics.errors.loadFailed',
      serverText: null,
    });
  });

  it('returns the load failed key for an error that is not an HTTP error', () => {
    expect(statisticsLoadFailureMessageOf(new Error('boom')).key).toBe(
      'admin.statistics.errors.loadFailed',
    );
  });
});
