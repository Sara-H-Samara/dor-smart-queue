export function base64UrlToBytes(base64UrlText: string): Uint8Array<ArrayBuffer> {
  const base64Text = base64UrlText.replace(/-/g, '+').replace(/_/g, '/');
  const paddedText = base64Text.padEnd(Math.ceil(base64Text.length / 4) * 4, '=');
  return Uint8Array.from(atob(paddedText), (character) => character.charCodeAt(0));
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  const binaryText = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binaryText).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
