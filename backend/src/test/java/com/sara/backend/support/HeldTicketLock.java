package com.sara.backend.support;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

public final class HeldTicketLock implements AutoCloseable {

    private static final long WAIT_SECONDS = 10;
    private static final long CHECK_INTERVAL_MILLISECONDS = 20;
    private static final String COUNT_SESSIONS_WAITING_FOR_LOCK = "select count(*) from pg_stat_activity"
            + " where datname = current_database() and wait_event_type = 'Lock'";

    private final ExecutorService lockingThread = Executors.newSingleThreadExecutor();
    private final CountDownLatch lockTaken = new CountDownLatch(1);
    private final CountDownLatch releaseRequested = new CountDownLatch(1);
    private final Future<?> lockingTransaction;

    private HeldTicketLock(TransactionTemplate transactionTemplate, Runnable lockingAction) {
        lockingTransaction = lockingThread.submit(() -> transactionTemplate.executeWithoutResult(transactionStatus -> {
            lockingAction.run();
            lockTaken.countDown();
            awaitReleaseRequest();
        }));
    }

    public static HeldTicketLock hold(PlatformTransactionManager transactionManager, Runnable lockingAction)
            throws Exception {
        HeldTicketLock heldTicketLock = new HeldTicketLock(new TransactionTemplate(transactionManager), lockingAction);
        if (!heldTicketLock.lockTaken.await(WAIT_SECONDS, TimeUnit.SECONDS)) {
            heldTicketLock.close();
            throw new AssertionError("The ticket lock was not taken in time.");
        }
        return heldTicketLock;
    }

    public static boolean awaitWaitingForLockOrDone(JdbcTemplate jdbcTemplate, Future<?> pendingRequest)
            throws Exception {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(WAIT_SECONDS));
        while (Instant.now().isBefore(deadline)) {
            if (pendingRequest.isDone()) {
                return false;
            }
            Long waitingSessionCount = jdbcTemplate.queryForObject(COUNT_SESSIONS_WAITING_FOR_LOCK, Long.class);
            if (waitingSessionCount != null && waitingSessionCount > 0) {
                return true;
            }
            try {
                pendingRequest.get(CHECK_INTERVAL_MILLISECONDS, TimeUnit.MILLISECONDS);
                return false;
            } catch (TimeoutException stillRunning) {
                continue;
            }
        }
        throw new AssertionError("The request neither answered nor waited for the lock in time.");
    }

    public void releaseAndCommit() throws Exception {
        releaseRequested.countDown();
        try {
            lockingTransaction.get(WAIT_SECONDS, TimeUnit.SECONDS);
        } catch (ExecutionException failure) {
            throw new AssertionError("The locking transaction failed", failure.getCause());
        }
    }

    @Override
    public void close() throws InterruptedException {
        releaseRequested.countDown();
        lockingThread.shutdown();
        lockingThread.awaitTermination(WAIT_SECONDS, TimeUnit.SECONDS);
    }

    private void awaitReleaseRequest() {
        try {
            releaseRequested.await(WAIT_SECONDS, TimeUnit.SECONDS);
        } catch (InterruptedException interruption) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Holding the ticket lock was interrupted.", interruption);
        }
    }
}
