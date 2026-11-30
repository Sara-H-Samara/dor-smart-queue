package com.sara.backend.services;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

@DisplayName("Automatic no-show policy")
class AutoNoShowPolicyTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 30, 9, 30);
    private static final int TIMEOUT_SECONDS = 120;

    private final AutoNoShowPolicy autoNoShowPolicy = new AutoNoShowPolicy(TIMEOUT_SECONDS);

    @Test
    @DisplayName("A ticket called just now has the full timeout left")
    void millisecondsUntilNoShow_justCalled_returnsFullTimeout() {
        assertEquals(120_000L, autoNoShowPolicy.millisecondsUntilNoShow(NOW, NOW));
    }

    @Test
    @DisplayName("A ticket called a while ago has the rest of the timeout left, to the millisecond")
    void millisecondsUntilNoShow_halfwayThrough_returnsRemainingTime() {
        LocalDateTime calledAt = NOW.minusSeconds(45).minusNanos(250_000_000);

        assertEquals(74_750L, autoNoShowPolicy.millisecondsUntilNoShow(calledAt, NOW));
    }

    @Test
    @DisplayName("A ticket called longer ago than the timeout has no time left, never a negative time")
    void millisecondsUntilNoShow_afterTimeout_returnsZero() {
        assertEquals(0L, autoNoShowPolicy.millisecondsUntilNoShow(NOW.minusSeconds(130), NOW));
    }

    @Test
    @DisplayName("A ticket without a call time has no countdown")
    void millisecondsUntilNoShow_withoutCallTime_returnsNull() {
        assertNull(autoNoShowPolicy.millisecondsUntilNoShow(null, NOW));
    }

    @Test
    @DisplayName("The timeout is the configured number of seconds")
    void timeoutSeconds_withConfiguredTimeout_returnsConfiguredValue() {
        assertEquals(45, new AutoNoShowPolicy(45).timeoutSeconds());
    }
}
