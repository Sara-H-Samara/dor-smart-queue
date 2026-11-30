package com.sara.backend.notifications;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("Push send executor")
class PushSendExecutorTest {

    private static final long WAIT_SECONDS = 5;

    private final PushSendExecutor pushSendExecutor = new PushSendExecutor();

    @AfterEach
    void stopExecutor() {
        pushSendExecutor.stopSending();
    }

    @Test
    void execute_twoJobsThatWaitForEachOther_runAtOnceOnPushSendThreads() throws Exception {
        CyclicBarrier bothJobsRunning = new CyclicBarrier(PushSendExecutor.THREAD_COUNT);
        CountDownLatch bothJobsFinished = new CountDownLatch(PushSendExecutor.THREAD_COUNT);
        Set<String> threadNames = ConcurrentHashMap.newKeySet();

        for (int job = 0; job < PushSendExecutor.THREAD_COUNT; job++) {
            pushSendExecutor.execute(() -> {
                threadNames.add(Thread.currentThread().getName());
                try {
                    bothJobsRunning.await(WAIT_SECONDS, TimeUnit.SECONDS);
                    bothJobsFinished.countDown();
                } catch (Exception barrierFailure) {
                    throw new IllegalStateException(barrierFailure);
                }
            });
        }

        assertTrue(bothJobsFinished.await(WAIT_SECONDS, TimeUnit.SECONDS));
        assertEquals(Set.of(PushSendExecutor.THREAD_NAME), threadNames);
    }
}
