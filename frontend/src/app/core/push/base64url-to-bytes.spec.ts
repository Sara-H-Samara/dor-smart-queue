import { base64UrlToBytes, bytesToBase64Url } from './base64url-to-bytes';

describe('base64url conversion', () => {
  it('base64UrlToBytes_textWithoutPadding_decodesAllBytes', () => {
    expect(Array.from(base64UrlToBytes('AQ'))).toEqual([1]);
    expect(Array.from(base64UrlToBytes('AQI'))).toEqual([1, 2]);
    expect(Array.from(base64UrlToBytes('AQID'))).toEqual([1, 2, 3]);
  });

  it('base64UrlToBytes_dashAndUnderscore_decodeAsPlusAndSlash', () => {
    expect(Array.from(base64UrlToBytes('-_8'))).toEqual([251, 255]);
  });

  it('base64UrlToBytes_emptyText_returnsNoBytes', () => {
    expect(base64UrlToBytes('')).toHaveLength(0);
  });

  it('bytesToBase64Url_anyBytes_usesDashUnderscoreAndNoPadding', () => {
    expect(bytesToBase64Url(new Uint8Array([251, 255]))).toBe('-_8');
    expect(bytesToBase64Url(new Uint8Array([1]))).toBe('AQ');
  });

  it('bytesToBase64Url_noBytes_returnsEmptyText', () => {
    expect(bytesToBase64Url(new Uint8Array())).toBe('');
  });

  it('roundTrip_everyByteValueAndLength_returnsSameBytes', () => {
    const allByteValues = Uint8Array.from({ length: 256 }, (unused, index) => index);
    for (let length = 0; length <= 4; length++) {
      const bytes = allByteValues.slice(250, 250 + length);
      expect(Array.from(base64UrlToBytes(bytesToBase64Url(bytes)))).toEqual(Array.from(bytes));
    }
    expect(Array.from(base64UrlToBytes(bytesToBase64Url(allByteValues)))).toEqual(
      Array.from(allByteValues),
    );
  });
});
