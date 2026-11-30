package com.sara.backend.notifications;

import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class PushSendExecutor {

    public static final int THREAD_COUNT = 2;
    public static final String THREAD_NAME = "push-send";

    static final int QUEUE_CAPACITY = 1000;

    private final BoundedWorkerExecutor sendWorker =
            new BoundedWorkerExecutor(THREAD_NAME, THREAD_COUNT, QUEUE_CAPACITY, "turn-near notification");

    public boolean execute(Runnable sendJob) {
        return sendWorker.execute(sendJob);
    }

    @EventListener(ContextClosedEvent.class)
    public void stopSending() {
        sendWorker.stop();
    }
}
