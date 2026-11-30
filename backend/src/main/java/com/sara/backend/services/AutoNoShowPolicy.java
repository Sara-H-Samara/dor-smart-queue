package com.sara.backend.services;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;

@Component
public class AutoNoShowPolicy {

    private final int timeoutSeconds;

    public AutoNoShowPolicy(@Value("${dor.auto-no-show.timeout-seconds:120}") int timeoutSeconds) {
        if (timeoutSeconds < 1) {
            throw new IllegalArgumentException("The automatic no-show timeout must be at least 1 second.");
        }
        this.timeoutSeconds = timeoutSeconds;
    }

    public LocalDateTime callTimeCutoff(LocalDateTime now) {
        return now.minusSeconds(timeoutSeconds);
    }

    public Long millisecondsUntilNoShow(LocalDateTime calledAt, LocalDateTime now) {
        if (calledAt == null) {
            return null;
        }
        long millisecondsLeft = Duration.between(now, calledAt.plusSeconds(timeoutSeconds)).toMillis();
        return Math.max(0, millisecondsLeft);
    }

    public int timeoutSeconds() {
        return timeoutSeconds;
    }
}
