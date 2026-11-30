package com.sara.backend.support;

import com.sara.backend.notifications.NotificationChannel;
import com.sara.backend.notifications.PushSendExecutor;
import com.sara.backend.notifications.TurnBecameNearEvent;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;

@Component
@Primary
public class RecordingNotificationChannel implements NotificationChannel {

    private static final long SEND_WAIT_SECONDS = 10;

    public record RecordedNotification(TurnBecameNearEvent event, String threadName) {
    }

    private final List<RecordedNotification> recordedNotifications = new CopyOnWriteArrayList<>();
    private final PushSendExecutor pushSendExecutor;

    public RecordingNotificationChannel(PushSendExecutor pushSendExecutor) {
        this.pushSendExecutor = pushSendExecutor;
    }

    @Override
    public void notifyTurnNear(TurnBecameNearEvent event) {
        recordedNotifications.add(new RecordedNotification(event, Thread.currentThread().getName()));
    }

    public void awaitQueuedNotifications() throws InterruptedException {
        CyclicBarrier allSendThreadsReached = new CyclicBarrier(PushSendExecutor.THREAD_COUNT);
        CountDownLatch earlierNotificationsFinished = new CountDownLatch(PushSendExecutor.THREAD_COUNT);
        for (int marker = 0; marker < PushSendExecutor.THREAD_COUNT; marker++) {
            boolean accepted = pushSendExecutor.execute(() -> {
                try {
                    allSendThreadsReached.await(SEND_WAIT_SECONDS, TimeUnit.SECONDS);
                    earlierNotificationsFinished.countDown();
                } catch (Exception barrierFailure) {
                    throw new IllegalStateException("The push send threads did not meet.", barrierFailure);
                }
            });
            if (!accepted) {
                throw new AssertionError("The push send queue did not accept the wait marker.");
            }
        }
        if (!earlierNotificationsFinished.await(SEND_WAIT_SECONDS, TimeUnit.SECONDS)) {
            throw new AssertionError("Queued turn-near notifications did not finish in time.");
        }
    }

    public List<RecordedNotification> all() {
        return List.copyOf(recordedNotifications);
    }

    public long countFor(Long ticketId) {
        return recordedNotifications.stream()
                .filter(recordedNotification -> recordedNotification.event().ticketId().equals(ticketId))
                .count();
    }

    public void clear() {
        recordedNotifications.clear();
    }
}
