import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import {
  FakePushBrowser,
  OLD_TEST_PUBLIC_KEY,
  TEST_AUTH_KEY,
  TEST_P256DH_KEY,
  TEST_PUBLIC_KEY,
  TEST_PUSH_ENDPOINT,
  stubMemoryLocalStorage,
  testTokenFor,
} from '../../testing/fake-push-browser';
import { PushSubscriptionService } from './push-subscription.service';

const PUBLIC_KEY_URL = `${environment.apiUrl}/api/push/public-key`;
const SAVE_URL = `${environment.apiUrl}/api/push/subscriptions`;
const REMOVE_URL = `${environment.apiUrl}/api/push/subscriptions/remove`;
const STUDENT_TOKEN = testTokenFor('student@example.com');
const OTHER_STUDENT_TOKEN = testTokenFor('other@example.com');
const PUSH_SAVED_STORAGE_KEY = 'dor_push_saved';

describe('PushSubscriptionService', () => {
  let fakePushBrowser: FakePushBrowser;
  let storedValues: Map<string, string>;
  let currentToken: string | null;
  let httpTesting: HttpTestingController;
  let pushSubscriptionService: PushSubscriptionService;

  beforeEach(() => {
    fakePushBrowser = new FakePushBrowser();
    fakePushBrowser.install();
    storedValues = stubMemoryLocalStorage();
    currentToken = STUDENT_TOKEN;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getToken: () => currentToken } },
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    pushSubscriptionService = TestBed.inject(PushSubscriptionService);
  });

  afterEach(() => {
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
      vi.unstubAllGlobals();
    }
  });

  async function answerPublicKey(): Promise<void> {
    const request = await vi.waitFor(() => httpTesting.expectOne(PUBLIC_KEY_URL));
    request.flush({ publicKey: TEST_PUBLIC_KEY });
  }

  async function answerSave(): Promise<void> {
    const request = await vi.waitFor(() => httpTesting.expectOne(SAVE_URL));
    request.flush(null, { status: 204, statusText: 'No Content' });
  }

  async function loadStateWithPublicKey() {
    const pendingState = pushSubscriptionService.loadState();
    await answerPublicKey();
    return pendingState;
  }

  async function turnOnAndSave() {
    await loadStateWithPublicKey();
    const pendingState = pushSubscriptionService.turnOn();
    await answerSave();
    return pendingState;
  }

  function markSavedRecordAsYesterday(): void {
    const savedRecord = JSON.parse(storedValues.get(PUSH_SAVED_STORAGE_KEY) ?? '{}');
    storedValues.set(PUSH_SAVED_STORAGE_KEY, JSON.stringify({ ...savedRecord, day: '2000-01-01' }));
  }

  it('turnOn_permissionGranted_subscribesWithUserVisibleOnlyAndSaves', async () => {
    await loadStateWithPublicKey();

    const pendingState = pushSubscriptionService.turnOn();
    const saveRequest = await vi.waitFor(() => httpTesting.expectOne(SAVE_URL));
    saveRequest.flush(null, { status: 204, statusText: 'No Content' });

    expect(await pendingState).toBe('on');
    expect(fakePushBrowser.register).toHaveBeenCalledWith('/push-worker.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    expect(fakePushBrowser.subscribe.mock.calls[0][0].userVisibleOnly).toBe(true);
    expect(saveRequest.request.method).toBe('POST');
    expect(saveRequest.request.body).toEqual({
      endpoint: TEST_PUSH_ENDPOINT,
      keys: { p256dh: TEST_P256DH_KEY, auth: TEST_AUTH_KEY },
    });
  });

  it('turnOn_permissionDenied_neverSubscribes', async () => {
    await loadStateWithPublicKey();
    fakePushBrowser.permissionAfterRequest = 'denied';

    expect(await pushSubscriptionService.turnOn()).toBe('denied');
    expect(fakePushBrowser.register).not.toHaveBeenCalled();
    expect(fakePushBrowser.subscribe).not.toHaveBeenCalled();
  });

  it('turnOn_permissionDismissed_showsOffAgain', async () => {
    await loadStateWithPublicKey();
    fakePushBrowser.permissionAfterRequest = 'default';

    expect(await pushSubscriptionService.turnOn()).toBe('off');
    expect(fakePushBrowser.subscribe).not.toHaveBeenCalled();
  });

  it('turnOn_saveFails_unsubscribesBrowser', async () => {
    await loadStateWithPublicKey();

    const pendingState = pushSubscriptionService.turnOn();
    const saveRequest = await vi.waitFor(() => httpTesting.expectOne(SAVE_URL));
    saveRequest.flush(null, { status: 500, statusText: 'Server Error' });

    expect(await pendingState).toBe('turnOnFailed');
    expect(fakePushBrowser.currentSubscription).toBeNull();
  });

  it('turnOn_pushServiceNotAllowed_returnsRejected', async () => {
    await loadStateWithPublicKey();

    const pendingState = pushSubscriptionService.turnOn();
    const saveRequest = await vi.waitFor(() => httpTesting.expectOne(SAVE_URL));
    saveRequest.flush(
      { message: 'This push service is not supported.' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(await pendingState).toBe('pushServiceRejected');
    expect(fakePushBrowser.currentSubscription).toBeNull();
  });

  it('turnOn_oldServerKey_resubscribesOnce', async () => {
    const subscriptionWithOldKey = fakePushBrowser.givenSubscribedBrowser();
    fakePushBrowser.subscribeFailures = [new DOMException('Old key', 'InvalidStateError')];
    await loadStateWithPublicKey();

    const pendingState = pushSubscriptionService.turnOn();
    await answerSave();

    expect(await pendingState).toBe('on');
    expect(subscriptionWithOldKey.unsubscribe).toHaveBeenCalledTimes(1);
    expect(fakePushBrowser.subscribe).toHaveBeenCalledTimes(2);
  });

  it('turnOn_subscriptionWithOldServerKey_unsubscribesOldBeforeSubscribing', async () => {
    const subscriptionWithOldKey = fakePushBrowser.givenSubscribedBrowser(OLD_TEST_PUBLIC_KEY);
    await loadStateWithPublicKey();

    const pendingState = pushSubscriptionService.turnOn();
    await answerSave();

    expect(await pendingState).toBe('on');
    expect(subscriptionWithOldKey.unsubscribe).toHaveBeenCalledTimes(1);
    expect(subscriptionWithOldKey.unsubscribe.mock.invocationCallOrder[0]).toBeLessThan(
      fakePushBrowser.subscribe.mock.invocationCallOrder[0],
    );
    expect(fakePushBrowser.currentSubscription).not.toBe(subscriptionWithOldKey);
  });

  it('loadState_subscriptionWithOldServerKey_returnsOffWithoutSaving', async () => {
    await turnOnAndSave();
    fakePushBrowser.givenSubscribedBrowser(OLD_TEST_PUBLIC_KEY);
    markSavedRecordAsYesterday();

    expect(await loadStateWithPublicKey()).toBe('off');
    httpTesting.expectNone(SAVE_URL);
  });

  it('loadState_subscriptionWithCurrentServerKey_returnsOn', async () => {
    await turnOnAndSave();
    fakePushBrowser.givenSubscribedBrowser(TEST_PUBLIC_KEY);

    expect(await loadStateWithPublicKey()).toBe('on');
  });

  it('loadState_subscriptionWithoutServerKey_treatsKeyAsUnknown', async () => {
    await turnOnAndSave();
    fakePushBrowser.givenSubscribedBrowser(null);

    expect(await loadStateWithPublicKey()).toBe('on');
  });

  it('turnOff_subscribed_removesOnServerThenUnsubscribes', async () => {
    await turnOnAndSave();
    const subscription = fakePushBrowser.currentSubscription!;

    const pendingState = pushSubscriptionService.turnOff();
    const removeRequest = await vi.waitFor(() => httpTesting.expectOne(REMOVE_URL));
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
    removeRequest.flush(null, { status: 204, statusText: 'No Content' });

    expect(await pendingState).toBe('off');
    expect(removeRequest.request.body).toEqual({ endpoint: TEST_PUSH_ENDPOINT });
    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
    expect(storedValues.has(PUSH_SAVED_STORAGE_KEY)).toBe(false);
  });

  it('turnOff_removeFails_keepsBrowserSubscription', async () => {
    await turnOnAndSave();
    const subscription = fakePushBrowser.currentSubscription!;

    const pendingState = pushSubscriptionService.turnOff();
    const removeRequest = await vi.waitFor(() => httpTesting.expectOne(REMOVE_URL));
    removeRequest.flush(null, { status: 500, statusText: 'Server Error' });

    expect(await pendingState).toBe('turnOffFailed');
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it('loadState_publicKeyNotFound_returnsHidden', async () => {
    const pendingState = pushSubscriptionService.loadState();
    const request = await vi.waitFor(() => httpTesting.expectOne(PUBLIC_KEY_URL));
    request.flush(
      { message: 'Push notifications are not available.' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(await pendingState).toBe('hidden');
  });

  it('loadState_publicKeyServerError_returnsHidden', async () => {
    const pendingState = pushSubscriptionService.loadState();
    const request = await vi.waitFor(() => httpTesting.expectOne(PUBLIC_KEY_URL));
    request.flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(await pendingState).toBe('hidden');
  });

  it('loadState_notSecureContext_returnsUnsupportedWithoutRequest', async () => {
    vi.stubGlobal('isSecureContext', false);

    expect(await pushSubscriptionService.loadState()).toBe('unsupported');
  });

  it('loadState_permissionDenied_returnsDenied', async () => {
    fakePushBrowser.permission = 'denied';

    expect(await loadStateWithPublicKey()).toBe('denied');
  });

  it('loadState_noBrowserSubscription_returnsOff', async () => {
    expect(await loadStateWithPublicKey()).toBe('off');
  });

  it('loadState_savedTodayBySameAccount_sendsNoRequest', async () => {
    await turnOnAndSave();

    expect(await loadStateWithPublicKey()).toBe('on');
    httpTesting.expectNone(SAVE_URL);
  });

  it('loadState_savedYesterday_savesOnce', async () => {
    await turnOnAndSave();
    markSavedRecordAsYesterday();

    const pendingState = pushSubscriptionService.loadState();
    await answerPublicKey();
    await answerSave();

    expect(await pendingState).toBe('on');
    expect(await loadStateWithPublicKey()).toBe('on');
    httpTesting.expectNone(SAVE_URL);
  });

  it('loadState_savedByOtherAccount_showsOffWithoutSaving', async () => {
    await turnOnAndSave();
    currentToken = OTHER_STUDENT_TOKEN;

    expect(await loadStateWithPublicKey()).toBe('off');
    httpTesting.expectNone(SAVE_URL);
  });

  it('loadState_anyState_neverAsksPermission', async () => {
    await loadStateWithPublicKey();
    fakePushBrowser.givenSubscribedBrowser();
    await loadStateWithPublicKey();
    fakePushBrowser.permission = 'denied';
    await loadStateWithPublicKey();

    expect(fakePushBrowser.requestPermission).not.toHaveBeenCalled();
    expect(fakePushBrowser.register).not.toHaveBeenCalled();
  });

  it('stopForSignOut_removeFails_stillUnsubscribes', async () => {
    await turnOnAndSave();
    const subscription = fakePushBrowser.currentSubscription!;

    const pendingStop = pushSubscriptionService.stopForSignOut();
    const removeRequest = await vi.waitFor(() => httpTesting.expectOne(REMOVE_URL));
    removeRequest.flush(null, { status: 500, statusText: 'Server Error' });
    await pendingStop;

    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
    expect(storedValues.has(PUSH_SAVED_STORAGE_KEY)).toBe(false);
  });

  it('stopForSignOut_noSubscription_sendsNothing', async () => {
    await pushSubscriptionService.stopForSignOut();

    httpTesting.expectNone(REMOVE_URL);
  });

  it('forgetDeviceAfterSessionExpiry_subscribed_unsubscribesWithoutRequest', async () => {
    const subscription = fakePushBrowser.givenSubscribedBrowser();

    await pushSubscriptionService.forgetDeviceAfterSessionExpiry();

    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
    httpTesting.expectNone(REMOVE_URL);
  });

  it('anyFlow_withTestEndpoint_neverLogsOrStoresEndpointOrKeys', async () => {
    const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((methodName) =>
      vi.spyOn(console, methodName),
    );

    await turnOnAndSave();
    markSavedRecordAsYesterday();
    const pendingState = pushSubscriptionService.loadState();
    await answerPublicKey();
    const failingResave = await vi.waitFor(() => httpTesting.expectOne(SAVE_URL));
    failingResave.flush(null, { status: 500, statusText: 'Server Error' });
    await pendingState;
    const pendingTurnOff = pushSubscriptionService.turnOff();
    (await vi.waitFor(() => httpTesting.expectOne(REMOVE_URL))).flush(null, {
      status: 500,
      statusText: 'Server Error',
    });
    await pendingTurnOff;

    const loggedText = consoleSpies
      .flatMap((spy) => spy.mock.calls.flat())
      .map(String)
      .join(' ');
    const storedText = Array.from(storedValues.values()).join(' ');
    for (const secretText of [
      TEST_PUSH_ENDPOINT,
      TEST_P256DH_KEY,
      TEST_AUTH_KEY,
      'student@example.com',
    ]) {
      expect(loggedText).not.toContain(secretText);
      expect(storedText).not.toContain(secretText);
    }
  });
});
