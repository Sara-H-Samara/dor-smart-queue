package com.sara.backend.notifications;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("Near turn detection executor")
class NearTurnDetectionExecutorTest {

    private static final long WAIT_SECONDS = 5;
    private static final int ONE_QUEUED_JOB = 1;

    private final NearTurnDetectionExecutor detectionExecutor = new NearTurnDetectionExecutor(ONE_QUEUED_JOB);
    private final CountDownLatch releaseRunningJob = new CountDownLatch(1);

    @AfterEach
    void stopExecutor() {
        releaseRunningJob.countDown();
        detectionExecutor.stopDetecting();
    }

    @Test
    void execute_whenQueueIsFull_skipsJobAndReturnsFalse() throws Exception {
        CountDownLatch queuedJobRan = new CountDownLatch(1);
        AtomicBoolean skippedJobRan = new AtomicBoolean(false);
        startJobThatWaitsForRelease();

        assertTrue(detectionExecutor.execute(queuedJobRan::countDown));
        assertFalse(detectionExecutor.execute(() -> skippedJobRan.set(true)));

        releaseRunningJob.countDown();
        assertTrue(queuedJobRan.await(WAIT_SECONDS, TimeUnit.SECONDS));
        detectionExecutor.stopDetecting();
        assertFalse(skippedJobRan.get());
    }

    @Test
    void execute_afterJobThrows_runsNextJobOnSameThread() throws Exception {
        AtomicReference<Thread> failingJobThread = new AtomicReference<>();
        AtomicReference<Thread> nextJobThread = new AtomicReference<>();
        CountDownLatch nextJobRan = new CountDownLatch(1);

        detectionExecutor.execute(() -> {
            failingJobThread.set(Thread.currentThread());
            throw new IllegalStateException("Detection failed on purpose.");
        });
        detectionExecutor.execute(() -> {
            nextJobThread.set(Thread.currentThread());
            nextJobRan.countDown();
        });

        assertTrue(nextJobRan.await(WAIT_SECONDS, TimeUnit.SECONDS));
        assertSame(failingJobThread.get(), nextJobThread.get());
    }

    @Test
    void execute_withJob_runsItOnNamedDaemonThread() throws Exception {
        AtomicReference<Thread> detectionThread = new AtomicReference<>();
        CountDownLatch jobRan = new CountDownLatch(1);

        detectionExecutor.execute(() -> {
            detectionThread.set(Thread.currentThread());
            jobRan.countDown();
        });

        assertTrue(jobRan.await(WAIT_SECONDS, TimeUnit.SECONDS));
        assertEquals(NearTurnDetectionExecutor.THREAD_NAME, detectionThread.get().getName());
        assertTrue(detectionThread.get().isDaemon());
    }

    @Test
    void stopDetecting_withQueuedJob_runsQueuedJobBeforeStopping() throws Exception {
        AtomicBoolean queuedJobRan = new AtomicBoolean(false);
        startJobThatWaitsForRelease();
        detectionExecutor.execute(() -> queuedJobRan.set(true));
        Thread stoppingThread = new Thread(detectionExecutor::stopDetecting);

        stoppingThread.start();
        releaseRunningJob.countDown();
        stoppingThread.join(TimeUnit.SECONDS.toMillis(WAIT_SECONDS));

        assertFalse(stoppingThread.isAlive());
        assertTrue(queuedJobRan.get());
    }

    @Test
    void execute_afterStop_skipsJobAndReturnsFalse() {
        detectionExecutor.stopDetecting();

        assertFalse(detectionExecutor.execute(() -> { }));
    }

    private void startJobThatWaitsForRelease() throws InterruptedException {
        CountDownLatch runningJobStarted = new CountDownLatch(1);
        detectionExecutor.execute(() -> {
            runningJobStarted.countDown();
            try {
                releaseRunningJob.await(WAIT_SECONDS, TimeUnit.SECONDS);
            } catch (InterruptedException interruption) {
                Thread.currentThread().interrupt();
            }
        });
        assertTrue(runningJobStarted.await(WAIT_SECONDS, TimeUnit.SECONDS));
    }
}
