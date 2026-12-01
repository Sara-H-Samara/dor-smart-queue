const TURN_NEAR_TITLE = 'Your turn is near';
const FALLBACK_BODY = 'Open Dor to see your ticket.';
const TURN_NEAR_TAG = 'dor-turn-near';
const TURN_NEAR_VIBRATION = [200, 100, 200];
const STUDENT_PAGE_PATH = '/student';
const LONGEST_PAYLOAD_TEXT = 100;

function isShortText(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= LONGEST_PAYLOAD_TEXT;
}

const FALLBACK_CONTENT = { body: FALLBACK_BODY, tag: TURN_NEAR_TAG };

function turnNearContentFrom(pushData) {
  if (!pushData) {
    return FALLBACK_CONTENT;
  }
  let payload;
  try {
    payload = pushData.json();
  } catch {
    return FALLBACK_CONTENT;
  }
  if (payload === null || typeof payload !== 'object') {
    return FALLBACK_CONTENT;
  }
  if (!isShortText(payload.ticketCode) || !isShortText(payload.serviceName)) {
    return FALLBACK_CONTENT;
  }
  return {
    body: `Ticket ${payload.ticketCode} · ${payload.serviceName}`,
    tag: `${TURN_NEAR_TAG}-${payload.ticketCode}`,
  };
}

function isStudentPage(windowClient) {
  return new URL(windowClient.url).pathname.startsWith(STUDENT_PAGE_PATH);
}

async function focusOrOpenStudentPage() {
  const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const studentClient = windowClients.find(isStudentPage);
  const chosenClient = studentClient ?? windowClients[0];
  if (chosenClient) {
    return chosenClient.focus();
  }
  return self.clients.openWindow(STUDENT_PAGE_PATH);
}

self.addEventListener('install', (installEvent) => {
  installEvent.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (activateEvent) => {
  activateEvent.waitUntil(self.clients.claim());
});

self.addEventListener('push', (pushEvent) => {
  const turnNearContent = turnNearContentFrom(pushEvent.data);
  pushEvent.waitUntil(
    self.registration.showNotification(TURN_NEAR_TITLE, {
      body: turnNearContent.body,
      tag: turnNearContent.tag,
      renotify: true,
      requireInteraction: true,
      vibrate: TURN_NEAR_VIBRATION,
      data: { url: STUDENT_PAGE_PATH },
    }),
  );
});

self.addEventListener('notificationclick', (clickEvent) => {
  clickEvent.notification.close();
  clickEvent.waitUntil(focusOrOpenStudentPage());
});
