import { ACCESS_DENIED_MESSAGE, NO_CONNECTION_MESSAGE } from '../../../core/api-failure';
import {
  httpErrorResponseWithMessage,
  httpErrorResponseWithStatus,
} from '../../../testing/http-failure';
import {
  INVALID_DATE_FALLBACK_MESSAGE,
  STATISTICS_LOAD_FAILED_MESSAGE,
  statisticsLoadErrorMessage,
} from './statistics-load-errors';

describe('statisticsLoadErrorMessage', () => {
  it('returns the server message when the date is not valid', () => {
    const badDate = httpErrorResponseWithMessage(400, 'The date cannot be in the future.');

    expect(statisticsLoadErrorMessage(badDate)).toBe('The date cannot be in the future.');
  });

  it('returns the fallback message for a bad request without a message', () => {
    expect(statisticsLoadErrorMessage(httpErrorResponseWithStatus(400))).toBe(
      INVALID_DATE_FALLBACK_MESSAGE,
    );
  });

  it('returns the access message when access is forbidden', () => {
    expect(statisticsLoadErrorMessage(httpErrorResponseWithStatus(403))).toBe(
      ACCESS_DENIED_MESSAGE,
    );
  });

  it('returns the connection message when the server cannot be reached', () => {
    expect(statisticsLoadErrorMessage(httpErrorResponseWithStatus(0))).toBe(NO_CONNECTION_MESSAGE);
  });

  it('does not use the server message for a status other than bad request', () => {
    const serverError = httpErrorResponseWithMessage(
      500,
      'Something went wrong. Please try again.',
    );

    expect(statisticsLoadErrorMessage(serverError)).toBe(STATISTICS_LOAD_FAILED_MESSAGE);
  });

  it('returns the load failure message for an error that is not an HTTP error', () => {
    expect(statisticsLoadErrorMessage(new Error('boom'))).toBe(STATISTICS_LOAD_FAILED_MESSAGE);
  });
});
