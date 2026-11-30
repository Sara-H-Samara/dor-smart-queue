package com.sara.backend.notifications.push;

import java.time.LocalDateTime;

public record PushTarget(
        Long subscriptionId,
        String endpoint,
        String p256dhKey,
        String authKey,
        LocalDateTime registeredAt
) {

    @Override
    public String toString() {
        return "PushTarget[subscriptionId=" + subscriptionId + "]";
    }
}
