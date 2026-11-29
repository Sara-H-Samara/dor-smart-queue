package com.sara.backend.services;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

@DisplayName("Automatic no-show configuration")
class AutoNoShowConfigurationTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 29, 9, 30);
    private static final String CHECK_INTERVAL_FIELD_OF_SCHEDULER = "checkIntervalSeconds";

    private final ApplicationContextRunner policyContextRunner =
            new ApplicationContextRunner().withUserConfiguration(AutoNoShowPolicy.class);

    private final ApplicationContextRunner schedulerContextRunner = new ApplicationContextRunner()
            .withBean(AutoNoShowService.class, () -> checkTime -> 0)
            .withUserConfiguration(AutoNoShowScheduler.class);

    @Test
    @DisplayName("Without properties a ticket expires two minutes after the call")
    void callTimeCutoff_withoutProperties_returnsTwoMinutesBeforeNow() {
        policyContextRunner.run(context -> {
            AutoNoShowPolicy autoNoShowPolicy = context.getBean(AutoNoShowPolicy.class);
            assertEquals(NOW.minusMinutes(2), autoNoShowPolicy.callTimeCutoff(NOW));
        });
    }

    @Test
    @DisplayName("A configured timeout is used for the cutoff")
    void callTimeCutoff_withConfiguredTimeout_returnsConfiguredSecondsBeforeNow() {
        policyContextRunner
                .withPropertyValues("dor.auto-no-show.timeout-seconds=45")
                .run(context -> {
                    AutoNoShowPolicy autoNoShowPolicy = context.getBean(AutoNoShowPolicy.class);
                    assertEquals(NOW.minusSeconds(45), autoNoShowPolicy.callTimeCutoff(NOW));
                });
    }

    @Test
    @DisplayName("A timeout below one second stops the server from starting")
    void createPolicy_withTimeoutBelowOne_failsToStart() {
        policyContextRunner
                .withPropertyValues("dor.auto-no-show.timeout-seconds=0")
                .run(context -> assertNotNull(context.getStartupFailure()));
    }

    @Test
    @DisplayName("Without properties the scheduler starts")
    void createScheduler_withoutProperties_starts() {
        schedulerContextRunner.run(context -> {
            assertNull(context.getStartupFailure());
            assertNotNull(context.getBean(AutoNoShowScheduler.class));
        });
    }

    @Test
    @DisplayName("Without properties the scheduler checks every 10 seconds")
    void createScheduler_withoutProperties_checksEveryTenSeconds() {
        schedulerContextRunner.run(context -> {
            AutoNoShowScheduler scheduler = context.getBean(AutoNoShowScheduler.class);
            assertEquals(10, ReflectionTestUtils.getField(scheduler, CHECK_INTERVAL_FIELD_OF_SCHEDULER));
        });
    }

    @Test
    @DisplayName("A check interval below one second stops the server from starting")
    void createScheduler_withCheckIntervalBelowOne_failsToStart() {
        schedulerContextRunner
                .withPropertyValues("dor.auto-no-show.check-interval-seconds=0")
                .run(context -> assertNotNull(context.getStartupFailure()));
    }
}
