package com.sara.backend.notifications;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

public class BoundedWorkerExecutor {

    private static final Logger LOGGER = LoggerFactory.getLogger(BoundedWorkerExecutor.class);
    private static final long STOP_WAIT_SECONDS = 5;

    private final ThreadPoolExecutor workerPool;
    private final String jobDescription;

    public BoundedWorkerExecutor(String threadName, int threadCount, int queueCapacity, String jobDescription) {
        this.jobDescription = jobDescription;
        this.workerPool = new ThreadPoolExecutor(
                threadCount, threadCount, 0L, TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(queueCapacity), job -> {
                    Thread workerThread = new Thread(job, threadName);
                    workerThread.setDaemon(true);
                    return workerThread;
                });
    }

    public boolean execute(Runnable job) {
        try {
            workerPool.execute(() -> runAndLogFailure(job));
            return true;
        } catch (RejectedExecutionException rejection) {
            LOGGER.warn("A {} was skipped because its queue is full or stopped.", jobDescription);
            return false;
        }
    }

    public void stop() {
        workerPool.shutdown();
        try {
            if (!workerPool.awaitTermination(STOP_WAIT_SECONDS, TimeUnit.SECONDS)) {
                workerPool.shutdownNow();
            }
        } catch (InterruptedException interruption) {
            workerPool.shutdownNow();
            Thread.currentThread().interrupt();
        }
    }

    private void runAndLogFailure(Runnable job) {
        try {
            job.run();
        } catch (RuntimeException jobFailure) {
            LOGGER.error("A {} failed.", jobDescription, jobFailure);
        }
    }
}
