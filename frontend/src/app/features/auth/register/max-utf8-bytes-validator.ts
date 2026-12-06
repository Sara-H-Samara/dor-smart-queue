import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const utf8Encoder = new TextEncoder();

export function maxUtf8BytesValidator(maxBytes: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const byteCount = utf8Encoder.encode(String(control.value ?? '')).length;
    return byteCount > maxBytes ? { maxUtf8Bytes: { maxBytes, byteCount } } : null;
  };
}
