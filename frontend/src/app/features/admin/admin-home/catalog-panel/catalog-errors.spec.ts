import { httpErrorResponseWithStatus } from '../../../../testing/http-failure';
import { catalogFailureMessageOf, counterFailureMessageOf } from './catalog-errors';

describe('counterFailureMessageOf', () => {
  it.each([
    [404, 'admin.catalog.errors.counterNotFound'],
    [400, 'admin.catalog.errors.counterInvalid'],
    [409, 'admin.catalog.errors.duplicateName'],
    [500, 'common.errors.generic'],
  ])('returns the message key for status %i', (status, expectedKey) => {
    expect(counterFailureMessageOf(httpErrorResponseWithStatus(status))).toEqual({
      key: expectedKey,
      serverText: null,
    });
  });
});

describe('catalogFailureMessageOf', () => {
  it.each([
    [409, 'admin.catalog.errors.duplicateName'],
    [404, 'admin.catalog.errors.notFound'],
    [400, 'admin.catalog.errors.invalidName'],
    [500, 'common.errors.generic'],
    [0, 'common.errors.generic'],
  ])('returns the message key for status %i', (status, expectedKey) => {
    expect(catalogFailureMessageOf(httpErrorResponseWithStatus(status))).toEqual({
      key: expectedKey,
      serverText: null,
    });
  });

  it('returns the generic key for an error that is not an HTTP error', () => {
    expect(catalogFailureMessageOf(new Error('boom')).key).toBe('common.errors.generic');
  });
});
