package com.sara.backend.services;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

@Component
@Profile("!test")
public class AutoNoShowScheduler {

    private static final Logger LOGGER = LoggerFactory.getLogger(AutoNoShowScheduler.class);

    private final AutoNoShowService autoNoShowService;
    private final int checkIntervalSeconds;
    private final ScheduledExecutorService checkScheduler = Executors.newSingleThreadScheduledExecutor(task -> {
        Thread checkThread = new Thread(task, "auto-no-show-check");
        checkThread.setDaemon(true);
        return checkThread;
    });

    public AutoNoShowScheduler(
            AutoNoShowService autoNoShowService,
            @Value("${dor.auto-no-show.check-interval-seconds:10}") int checkIntervalSeconds) {
        if (checkIntervalSeconds < 1) {
            throw new IllegalArgumentException("The automatic no-show check interval must be at least 1 second.");
        }
        this.autoNoShowService = autoNoShowService;
        this.checkIntervalSeconds = checkIntervalSeconds;
    }

    @PostConstruct
    public void startCheckingExpiredTickets() {
        checkScheduler.scheduleWithFixedDelay(
                this::markExpiredTicketsAndKeepSchedule,
                checkIntervalSeconds, checkIntervalSeconds, TimeUnit.SECONDS);
    }

    @PreDestroy
    public void stopCheckingExpiredTickets() {
        checkScheduler.shutdownNow();
    }

    private void markExpiredTicketsAndKeepSchedule() {
        try {
            autoNoShowService.markExpiredCalledTicketsNoShow(LocalDateTime.now());
        } catch (RuntimeException checkFailure) {
            LOGGER.warn("Checking for expired called tickets failed.", checkFailure);
        }
    }
}
