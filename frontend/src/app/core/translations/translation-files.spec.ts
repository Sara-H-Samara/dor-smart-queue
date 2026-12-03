import arabicTranslation from './ar.json';
import englishTranslation from './en.json';

function keyPathsOf(translation: object, prefix = ''): string[] {
  return Object.entries(translation).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? keyPathsOf(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

function textAt(translation: object, keyPath: string): unknown {
  return keyPath
    .split('.')
    .reduce<unknown>((value, key) => (value as Record<string, unknown>)[key], translation);
}

describe('translation files', () => {
  it('have the same keys in English and Arabic', () => {
    expect(keyPathsOf(arabicTranslation).sort()).toEqual(keyPathsOf(englishTranslation).sort());
  });

  it('have no empty text in English or Arabic', () => {
    const emptyKeys = [englishTranslation, arabicTranslation].flatMap((translation) =>
      keyPathsOf(translation).filter((keyPath) => textAt(translation, keyPath) === ''),
    );

    expect(emptyKeys).toEqual([]);
  });
});
