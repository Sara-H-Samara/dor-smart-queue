import { HttpErrorResponse } from '@angular/common/http';

const EMAIL_ALREADY_REGISTERED_STATUS = 409;

export function registrationErrorMessageKey(error: HttpErrorResponse): string {
  return error.status === EMAIL_ALREADY_REGISTERED_STATUS
    ? 'auth.register.emailTaken'
    : 'auth.register.failed';
}
