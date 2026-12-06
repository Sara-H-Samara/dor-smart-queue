import { ROLE_LABEL_KEYS, needsConfirmation } from './role-labels';

describe('needsConfirmation', () => {
  it('needs a confirmation when the new role is admin', () => {
    expect(needsConfirmation('STUDENT', 'ADMIN')).toBe(true);
    expect(needsConfirmation('STAFF', 'ADMIN')).toBe(true);
  });

  it('needs a confirmation when the old role is admin', () => {
    expect(needsConfirmation('ADMIN', 'STAFF')).toBe(true);
    expect(needsConfirmation('ADMIN', 'STUDENT')).toBe(true);
  });

  it('needs no confirmation between student and staff', () => {
    expect(needsConfirmation('STUDENT', 'STAFF')).toBe(false);
    expect(needsConfirmation('STAFF', 'STUDENT')).toBe(false);
  });
});

describe('ROLE_LABEL_KEYS', () => {
  it('names the translation key of each role', () => {
    expect(ROLE_LABEL_KEYS).toEqual({
      STUDENT: 'admin.roles.student',
      STAFF: 'admin.roles.staff',
      ADMIN: 'admin.roles.admin',
    });
  });
});
