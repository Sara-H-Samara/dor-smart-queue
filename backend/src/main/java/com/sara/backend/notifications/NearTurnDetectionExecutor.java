package com.sara.backend.notifications;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Component
public class NearTurnDetectionExecutor {

    static final int QUEUE_CAPACITY = 1000;
    static final String THREAD_NAME = "near-turn-detection";

    private static final Logger LOGGER = LoggerFactory.getLogger(NearTurnDetectionExecutor.class);
    private static final long STOP_WAIT_SECONDS = 5;

    private final ThreadPoolExecutor detectionWorker;

    public NearTurnDetectionExecutor() {
        this(QUEUE_CAPACITY);
    }

    NearTurnDetectionExecutor(int queueCapacity) {
        detectionWorker = new ThreadPoolExecutor(
                1, 1, 0L, TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(queueCapacity), detectionJob -> {
                    Thread detectionThread = new Thread(detectionJob, THREAD_NAME);
                    detectionThread.setDaemon(true);
                    return detectionThread;
                });
    }

    public boolean execute(Runnable detectionJob) {
        try {
            detectionWorker.execute(() -> runAndLogFailure(detectionJob));
            return true;
        } catch (RejectedExecutionException rejection) {
            LOGGER.warn("A near turn detection was skipped because the detection queue is full or stopped.");
            return false;
        }
    }

    @EventListener(ContextClosedEvent.class)
    public void stopDetecting() {
        detectionWorker.shutdown();
        try {
            if (!detectionWorker.awaitTermination(STOP_WAIT_SECONDS, TimeUnit.SECONDS)) {
                detectionWorker.shutdownNow();
            }
        } catch (InterruptedException interruption) {
            detectionWorker.shutdownNow();
            Thread.currentThread().interrupt();
        }
    }

    private void runAndLogFailure(Runnable detectionJob) {
        try {
            detectionJob.run();
        } catch (RuntimeException detectionFailure) {
            LOGGER.error("A near turn detection failed.", detectionFailure);
        }
    }
}
