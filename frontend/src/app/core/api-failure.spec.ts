import { httpErrorResponseWithStatus } from '../testing/http-failure';
import { isHttpStatus } from './api-failure';

describe('isHttpStatus', () => {
  it('returns true for a matching status', () => {
    expect(isHttpStatus(httpErrorResponseWithStatus(409), 409)).toBe(true);
  });

  it('returns false for a different status', () => {
    expect(isHttpStatus(httpErrorResponseWithStatus(404), 409)).toBe(false);
  });

  it('returns false for an error that is not an HTTP error', () => {
    expect(isHttpStatus(new Error('boom'), 409)).toBe(false);
  });
});
