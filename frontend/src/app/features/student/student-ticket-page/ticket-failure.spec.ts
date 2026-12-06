import { httpErrorResponseWithStatus } from '../../../testing/http-failure';
import { isConflict, isNoActiveTicket, messageKeyForTicketFailure } from './ticket-failure';

describe('isNoActiveTicket', () => {
  it('returns true for a not-found status', () => {
    expect(isNoActiveTicket(httpErrorResponseWithStatus(404))).toBe(true);
  });

  it('returns false for a conflict status', () => {
    expect(isNoActiveTicket(httpErrorResponseWithStatus(409))).toBe(false);
  });

  it('returns false for an error that is not an HTTP error', () => {
    expect(isNoActiveTicket(new Error('boom'))).toBe(false);
  });
});

describe('isConflict', () => {
  it('returns true for a conflict status', () => {
    expect(isConflict(httpErrorResponseWithStatus(409))).toBe(true);
  });

  it('returns false for a not-found status', () => {
    expect(isConflict(httpErrorResponseWithStatus(404))).toBe(false);
  });

  it('returns false for an error that is not an HTTP error', () => {
    expect(isConflict(new Error('boom'))).toBe(false);
  });
});

describe('messageKeyForTicketFailure', () => {
  it('returns the generic message key for a server error', () => {
    expect(messageKeyForTicketFailure(httpErrorResponseWithStatus(500))).toBe(
      'common.errors.generic',
    );
  });

  it('returns the connection message key when the network fails', () => {
    expect(messageKeyForTicketFailure(httpErrorResponseWithStatus(0))).toBe(
      'common.errors.noConnection',
    );
  });

  it('returns the generic message key for an error that is not an HTTP error', () => {
    expect(messageKeyForTicketFailure(new Error('boom'))).toBe('common.errors.generic');
  });
});
