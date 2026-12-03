import { isolateText } from './isolate-text';

describe('isolateText', () => {
  it('wraps the text in a first strong isolate and a pop directional isolate', () => {
    expect(isolateText('Sara')).toBe('⁨Sara⁩');
  });

  it('wraps Arabic text the same way', () => {
    expect(isolateText('سارة')).toBe('⁨سارة⁩');
  });
});
