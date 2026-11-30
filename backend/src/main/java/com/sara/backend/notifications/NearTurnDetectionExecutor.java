package com.sara.backend.notifications;

import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class NearTurnDetectionExecutor {

    static final int QUEUE_CAPACITY = 1000;
    static final String THREAD_NAME = "near-turn-detection";

    private static final int ONE_THREAD = 1;

    private final BoundedWorkerExecutor detectionWorker;

    public NearTurnDetectionExecutor() {
        this(QUEUE_CAPACITY);
    }

    NearTurnDetectionExecutor(int queueCapacity) {
        detectionWorker = new BoundedWorkerExecutor(THREAD_NAME, ONE_THREAD, queueCapacity, "near turn detection");
    }

    public boolean execute(Runnable detectionJob) {
        return detectionWorker.execute(detectionJob);
    }

    @EventListener(ContextClosedEvent.class)
    public void stopDetecting() {
        detectionWorker.stop();
    }
}
