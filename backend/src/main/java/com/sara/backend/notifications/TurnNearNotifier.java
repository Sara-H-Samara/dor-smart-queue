package com.sara.backend.notifications;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class TurnNearNotifier {

    private final NotificationChannel notificationChannel;
    private final PushSendExecutor pushSendExecutor;

    public TurnNearNotifier(NotificationChannel notificationChannel, PushSendExecutor pushSendExecutor) {
        this.notificationChannel = notificationChannel;
        this.pushSendExecutor = pushSendExecutor;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void scheduleNotificationAfterCommit(TurnBecameNearEvent event) {
        pushSendExecutor.execute(() -> notificationChannel.notifyTurnNear(event));
    }
}
