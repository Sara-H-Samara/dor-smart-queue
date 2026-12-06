import { UserRole } from '../../../core/models/user-role.model';

export const ROLE_LABEL_KEYS: Readonly<Record<UserRole, string>> = {
  STUDENT: 'admin.roles.student',
  STAFF: 'admin.roles.staff',
  ADMIN: 'admin.roles.admin',
};

export function needsConfirmation(oldRole: UserRole, newRole: UserRole): boolean {
  return oldRole === 'ADMIN' || newRole === 'ADMIN';
}
