import {
  httpErrorResponseWithMessage,
  httpErrorResponseWithStatus,
} from '../../../testing/http-failure';
import { roleChangeFailureMessageOf, userListFailureMessageOf } from './role-change-errors';

describe('userListFailureMessageOf', () => {
  it('returns the no connection key when the server cannot be reached', () => {
    expect(userListFailureMessageOf(httpErrorResponseWithStatus(0))).toEqual({
      key: 'common.errors.noConnection',
      serverText: null,
    });
  });

  it('returns the load failure key for any other error', () => {
    expect(userListFailureMessageOf(httpErrorResponseWithStatus(500)).key).toBe(
      'admin.users.errors.listFailed',
    );
    expect(userListFailureMessageOf(new Error('boom')).key).toBe('admin.users.errors.listFailed');
  });
});

describe('roleChangeFailureMessageOf', () => {
  it('returns the conflict key with the server text for a conflict', () => {
    const conflict = httpErrorResponseWithMessage(
      409,
      "Cancel or finish this student's ticket first.",
    );

    expect(roleChangeFailureMessageOf(conflict)).toEqual({
      key: 'admin.users.errors.conflictFallback',
      serverText: "Cancel or finish this student's ticket first.",
    });
  });

  it('returns the conflict key without a server text for a conflict without a message', () => {
    expect(roleChangeFailureMessageOf(httpErrorResponseWithStatus(409))).toEqual({
      key: 'admin.users.errors.conflictFallback',
      serverText: null,
    });
  });

  it.each([
    [400, 'admin.users.errors.invalidRole'],
    [403, 'common.errors.accessDenied'],
    [404, 'admin.users.errors.notFound'],
    [0, 'common.errors.noConnection'],
    [500, 'common.errors.generic'],
  ])('returns the fixed key for status %i', (status, expectedKey) => {
    expect(roleChangeFailureMessageOf(httpErrorResponseWithStatus(status))).toEqual({
      key: expectedKey,
      serverText: null,
    });
  });

  it('does not use the server message for a status other than conflict', () => {
    const notFound = httpErrorResponseWithMessage(404, 'User not found.');

    expect(roleChangeFailureMessageOf(notFound).serverText).toBeNull();
  });

  it('returns the generic key for an error that is not an HTTP error', () => {
    expect(roleChangeFailureMessageOf(new Error('boom')).key).toBe('common.errors.generic');
  });
});
