import { FormControl } from '@angular/forms';

import { maxUtf8BytesValidator } from './max-utf8-bytes-validator';

describe('maxUtf8BytesValidator', () => {
  const validate = maxUtf8BytesValidator(72);

  it('accepts an empty value', () => {
    expect(validate(new FormControl(''))).toBeNull();
  });

  it('accepts a control that has no value', () => {
    expect(maxUtf8BytesValidator(2)(new FormControl(null))).toBeNull();
  });

  it('accepts 72 characters of English letters', () => {
    expect(validate(new FormControl('a'.repeat(72)))).toBeNull();
  });

  it('accepts exactly 72 bytes of Arabic letters', () => {
    expect(validate(new FormControl('ا'.repeat(36)))).toBeNull();
  });

  it('rejects 73 characters of English letters', () => {
    expect(validate(new FormControl('a'.repeat(73)))).toEqual({
      maxUtf8Bytes: { maxBytes: 72, byteCount: 73 },
    });
  });

  it('rejects 73 bytes made of Arabic letters and one English letter', () => {
    expect(validate(new FormControl('ا'.repeat(36) + 'a'))).not.toBeNull();
  });

  it('rejects 40 Arabic letters', () => {
    expect(validate(new FormControl('ا'.repeat(40)))).not.toBeNull();
  });

  it('counts a four-byte emoji as four bytes', () => {
    expect(validate(new FormControl('😀'.repeat(18)))).toBeNull();
    expect(validate(new FormControl('😀'.repeat(19)))).not.toBeNull();
  });
});
