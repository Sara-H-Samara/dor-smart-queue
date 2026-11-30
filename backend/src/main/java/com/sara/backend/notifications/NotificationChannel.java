package com.sara.backend.notifications;

public interface NotificationChannel {

    void notifyTurnNear(TurnBecameNearEvent event);
}
