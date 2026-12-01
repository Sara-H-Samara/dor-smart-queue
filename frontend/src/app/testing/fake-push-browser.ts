import { vi } from 'vitest';

import { base64UrlToBytes } from '../core/push/base64url-to-bytes';

export const TEST_PUSH_ENDPOINT = 'https://fcm.googleapis.com/fcm/send/test-device-token-9f3a';
export const TEST_P256DH_KEY = 'BTestP256dhKeyValueThatMustNeverBeLogged';
export const TEST_AUTH_KEY = 'TestAuthKeyNeverLogged';
export const TEST_PUBLIC_KEY = 'BPublicServerKey';
export const OLD_TEST_PUBLIC_KEY = 'BOldServerKey000';

export interface FakeBrowserSubscription {
  endpoint: string;
  options: { applicationServerKey: ArrayBuffer | null };
  toJSON: () => { endpoint: string; keys: Record<string, string> };
  unsubscribe: ReturnType<typeof vi.fn>;
}

export class FakePushBrowser {
  permission: NotificationPermission = 'default';
  permissionAfterRequest: NotificationPermission = 'granted';
  currentSubscription: FakeBrowserSubscription | null = null;
  isRegistered = false;
  subscribeFailures: Error[] = [];

  readonly requestPermission = vi.fn(async () => {
    this.permission = this.permissionAfterRequest;
    return this.permissionAfterRequest;
  });
  readonly subscribe = vi.fn(async (subscribeOptions: PushSubscriptionOptionsInit) => {
    const nextFailure = this.subscribeFailures.shift();
    if (nextFailure) {
      throw nextFailure;
    }
    this.currentSubscription ??= this.newSubscription(
      new Uint8Array(subscribeOptions.applicationServerKey as Uint8Array).buffer,
    );
    return this.currentSubscription;
  });
  readonly getSubscription = vi.fn(async () => this.currentSubscription);
  readonly registration = {
    pushManager: { subscribe: this.subscribe, getSubscription: this.getSubscription },
  };
  readonly register = vi.fn(async () => {
    this.isRegistered = true;
    return this.registration;
  });
  readonly getRegistration = vi.fn(async () => (this.isRegistered ? this.registration : undefined));

  install(): void {
    const fakeBrowser = this;
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('PushManager', class {});
    vi.stubGlobal('Notification', {
      get permission() {
        return fakeBrowser.permission;
      },
      requestPermission: this.requestPermission,
    });
    vi.stubGlobal('navigator', {
      serviceWorker: {
        register: this.register,
        getRegistration: this.getRegistration,
        get ready() {
          return Promise.resolve(fakeBrowser.registration);
        },
      },
    });
  }

  givenSubscribedBrowser(serverKeyText: string | null = TEST_PUBLIC_KEY): FakeBrowserSubscription {
    this.permission = 'granted';
    this.isRegistered = true;
    this.currentSubscription = this.newSubscription(
      serverKeyText === null ? null : base64UrlToBytes(serverKeyText).buffer,
    );
    return this.currentSubscription;
  }

  private newSubscription(serverKey: ArrayBuffer | null): FakeBrowserSubscription {
    const subscription: FakeBrowserSubscription = {
      endpoint: TEST_PUSH_ENDPOINT,
      options: { applicationServerKey: serverKey },
      toJSON: () => ({
        endpoint: TEST_PUSH_ENDPOINT,
        keys: { p256dh: TEST_P256DH_KEY, auth: TEST_AUTH_KEY },
      }),
      unsubscribe: vi.fn(async () => {
        if (this.currentSubscription === subscription) {
          this.currentSubscription = null;
        }
        return true;
      }),
    };
    return subscription;
  }
}

export function stubMemoryLocalStorage(): Map<string, string> {
  const storedValues = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storedValues.get(key) ?? null,
    setItem: (key: string, value: string) => void storedValues.set(key, value),
    removeItem: (key: string) => void storedValues.delete(key),
  });
  return storedValues;
}

export function testTokenFor(accountName: string): string {
  const payloadText = JSON.stringify({ sub: accountName, role: 'STUDENT' });
  const payloadPart = btoa(payloadText).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${payloadPart}.signature`;
}
