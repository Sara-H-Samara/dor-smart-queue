import { FakePushBrowser } from '../../testing/fake-push-browser';
import { isPushSupported } from './push-support';

describe('isPushSupported', () => {
  beforeEach(() => new FakePushBrowser().install());

  afterEach(() => vi.unstubAllGlobals());

  it('isPushSupported_notSecureContext_returnsFalse', () => {
    vi.stubGlobal('isSecureContext', false);

    expect(isPushSupported()).toBe(false);
  });

  it('isPushSupported_noPushManager_returnsFalse', () => {
    vi.stubGlobal('PushManager', undefined);
    delete (globalThis as Record<string, unknown>)['PushManager'];

    expect(isPushSupported()).toBe(false);
  });

  it('isPushSupported_noServiceWorker_returnsFalse', () => {
    vi.stubGlobal('navigator', {});

    expect(isPushSupported()).toBe(false);
  });

  it('isPushSupported_allPresent_returnsTrue', () => {
    expect(isPushSupported()).toBe(true);
  });
});
