import { readFileSync } from 'node:fs';

const PUSH_WORKER_SOURCE = readFileSync('public/push-worker.js', 'utf8');
const FALLBACK_BODY = 'Open Dor to see your ticket.';

type WorkerListener = (workerEvent: unknown) => void;

interface ShownNotificationOptions {
  body: string;
  tag: string;
  renotify: boolean;
  requireInteraction: boolean;
  vibrate: number[];
}

interface FakeWindowClient {
  url: string;
  focus: ReturnType<typeof vi.fn>;
}

class FakeWorkerScope {
  readonly listeners = new Map<string, WorkerListener>();
  readonly showNotification = vi.fn(
    async (title: string, notificationOptions: ShownNotificationOptions) => undefined,
  );
  readonly openWindow = vi.fn(async () => null);
  readonly skipWaiting = vi.fn(async () => undefined);
  readonly claim = vi.fn(async () => undefined);
  readonly awaitedWork: Promise<unknown>[] = [];
  windowClients: FakeWindowClient[] = [];

  readonly self = {
    addEventListener: (eventName: string, listener: WorkerListener) =>
      this.listeners.set(eventName, listener),
    skipWaiting: this.skipWaiting,
    registration: { showNotification: this.showNotification },
    clients: {
      matchAll: vi.fn(async () => this.windowClients),
      openWindow: this.openWindow,
      claim: this.claim,
    },
  };

  constructor() {
    new Function('self', PUSH_WORKER_SOURCE)(this.self);
  }

  async dispatchPush(pushData: { json: () => unknown } | null): Promise<void> {
    await this.dispatch('push', { data: pushData });
  }

  async dispatchNotificationClick(): Promise<ReturnType<typeof vi.fn>> {
    const close = vi.fn();
    await this.dispatch('notificationclick', { notification: { close } });
    return close;
  }

  async dispatchLifecycleEvent(eventName: 'install' | 'activate'): Promise<void> {
    await this.dispatch(eventName, {});
  }

  private async dispatch(eventName: string, eventFields: object): Promise<void> {
    const pendingWork: Promise<unknown>[] = [];
    this.listeners.get(eventName)?.({
      ...eventFields,
      waitUntil: (work: Promise<unknown>) => pendingWork.push(work),
    });
    this.awaitedWork.push(...pendingWork);
    await Promise.all(pendingWork);
  }
}

function pushDataWithJson(payload: unknown) {
  return { json: () => payload };
}

function windowClientAt(url: string): FakeWindowClient {
  return { url, focus: vi.fn(async () => undefined) };
}

describe('push worker', () => {
  let workerScope: FakeWorkerScope;

  beforeEach(() => {
    workerScope = new FakeWorkerScope();
  });

  function shownOptions(callIndex = 0): ShownNotificationOptions {
    return workerScope.showNotification.mock.calls[callIndex][1];
  }

  function shownBody(): string {
    return shownOptions().body;
  }

  it('install_newVersion_skipsWaiting', async () => {
    await workerScope.dispatchLifecycleEvent('install');

    expect(workerScope.skipWaiting).toHaveBeenCalledTimes(1);
    expect(workerScope.awaitedWork).toEqual([workerScope.skipWaiting.mock.results[0].value]);
  });

  it('activate_newVersion_claimsOpenTabs', async () => {
    await workerScope.dispatchLifecycleEvent('activate');

    expect(workerScope.claim).toHaveBeenCalledTimes(1);
    expect(workerScope.awaitedWork).toEqual([workerScope.claim.mock.results[0].value]);
  });

  it('push_validPayload_showsTitleAndBody', async () => {
    await workerScope.dispatchPush(
      pushDataWithJson({ ticketCode: 'R-007', serviceName: 'Registration' }),
    );

    expect(workerScope.showNotification).toHaveBeenCalledWith('Your turn is near', {
      body: 'Ticket R-007 · Registration',
      tag: 'dor-turn-near-R-007',
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200],
      data: { url: '/student' },
    });
  });

  it('push_twoTickets_useDifferentTags', async () => {
    await workerScope.dispatchPush(
      pushDataWithJson({ ticketCode: 'R-007', serviceName: 'Registration' }),
    );
    await workerScope.dispatchPush(
      pushDataWithJson({ ticketCode: 'R-008', serviceName: 'Registration' }),
    );

    expect(shownOptions(0).tag).toBe('dor-turn-near-R-007');
    expect(shownOptions(1).tag).toBe('dor-turn-near-R-008');
  });

  it('push_invalidPayload_usesGeneralTagWithRenotify', async () => {
    await workerScope.dispatchPush(null);

    expect(shownOptions().tag).toBe('dor-turn-near');
    expect(shownOptions().renotify).toBe(true);
  });

  it('push_anyPayload_requiresInteractionAndVibrates', async () => {
    await workerScope.dispatchPush(
      pushDataWithJson({ ticketCode: 'R-007', serviceName: 'Registration' }),
    );
    await workerScope.dispatchPush(null);

    for (const callIndex of [0, 1]) {
      expect(shownOptions(callIndex).requireInteraction).toBe(true);
      expect(shownOptions(callIndex).vibrate).toEqual([200, 100, 200]);
    }
  });

  it('push_invalidJson_stillShowsFallback', async () => {
    await workerScope.dispatchPush({
      json: () => {
        throw new SyntaxError('Unexpected token');
      },
    });

    expect(workerScope.showNotification).toHaveBeenCalledTimes(1);
    expect(shownBody()).toBe(FALLBACK_BODY);
  });

  it('push_noData_stillShowsFallback', async () => {
    await workerScope.dispatchPush(null);

    expect(workerScope.showNotification).toHaveBeenCalledTimes(1);
    expect(shownBody()).toBe(FALLBACK_BODY);
  });

  it('push_nonStringFields_stillShowsFallback', async () => {
    const badPayloads: unknown[] = [
      { ticketCode: 7, serviceName: 'Registration' },
      { ticketCode: 'R-007', serviceName: null },
      { ticketCode: '', serviceName: 'Registration' },
      { ticketCode: 'R-007', serviceName: 'x'.repeat(101) },
      'R-007',
      null,
    ];

    for (const badPayload of badPayloads) {
      workerScope.showNotification.mockClear();
      await workerScope.dispatchPush(pushDataWithJson(badPayload));
      expect(shownBody()).toBe(FALLBACK_BODY);
    }
  });

  it('notificationClick_studentTabOpen_focusesIt', async () => {
    const otherTab = windowClientAt('http://localhost:4200/login');
    const studentTab = windowClientAt('http://localhost:4200/student');
    workerScope.windowClients = [otherTab, studentTab];

    const close = await workerScope.dispatchNotificationClick();

    expect(close).toHaveBeenCalledTimes(1);
    expect(studentTab.focus).toHaveBeenCalledTimes(1);
    expect(otherTab.focus).not.toHaveBeenCalled();
    expect(workerScope.openWindow).not.toHaveBeenCalled();
  });

  it('notificationClick_onlyOtherDorTabOpen_focusesIt', async () => {
    const otherTab = windowClientAt('http://localhost:4200/login');
    workerScope.windowClients = [otherTab];

    await workerScope.dispatchNotificationClick();

    expect(otherTab.focus).toHaveBeenCalledTimes(1);
    expect(workerScope.openWindow).not.toHaveBeenCalled();
  });

  it('notificationClick_noTab_opensStudentPage', async () => {
    await workerScope.dispatchNotificationClick();

    expect(workerScope.openWindow).toHaveBeenCalledWith('/student');
  });
});
