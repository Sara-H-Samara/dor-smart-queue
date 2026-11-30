package com.sara.backend.support;

import com.sara.backend.notifications.NearTurnDetectionExecutor;
import com.sara.backend.notifications.TurnBecameNearEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

@Component
public class RecordedTurnBecameNearEvents {

    private static final long DETECTION_WAIT_SECONDS = 10;

    private final List<TurnBecameNearEvent> recordedEvents = new CopyOnWriteArrayList<>();
    private final NearTurnDetectionExecutor nearTurnDetectionExecutor;

    public RecordedTurnBecameNearEvents(NearTurnDetectionExecutor nearTurnDetectionExecutor) {
        this.nearTurnDetectionExecutor = nearTurnDetectionExecutor;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void recordAfterCommit(TurnBecameNearEvent event) {
        recordedEvents.add(event);
    }

    public void awaitQueuedDetections() throws InterruptedException {
        CountDownLatch earlierDetectionsFinished = new CountDownLatch(1);
        if (!nearTurnDetectionExecutor.execute(earlierDetectionsFinished::countDown)) {
            throw new AssertionError("The near turn detection queue did not accept the wait marker.");
        }
        if (!earlierDetectionsFinished.await(DETECTION_WAIT_SECONDS, TimeUnit.SECONDS)) {
            throw new AssertionError("Queued near turn detections did not finish in time.");
        }
    }

    public List<TurnBecameNearEvent> all() {
        return List.copyOf(recordedEvents);
    }

    public long countFor(Long ticketId) {
        return recordedEvents.stream().filter(event -> event.ticketId().equals(ticketId)).count();
    }

    public void clear() {
        recordedEvents.clear();
    }
}
