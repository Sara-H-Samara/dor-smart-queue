package com.sara.backend.support;

import org.springframework.mock.web.MockHttpServletResponse;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public final class SimultaneousRequests {

    private SimultaneousRequests() {
    }

    public static <T> List<T> runAtTheSameTime(List<Callable<T>> tasks) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(tasks.size());
        CountDownLatch startSignal = new CountDownLatch(1);
        try {
            List<Future<T>> pendingResults = new ArrayList<>();
            for (Callable<T> task : tasks) {
                pendingResults.add(executor.submit(() -> {
                    startSignal.await();
                    return task.call();
                }));
            }
            startSignal.countDown();
            List<T> results = new ArrayList<>();
            for (Future<T> pendingResult : pendingResults) {
                results.add(getOrRethrow(pendingResult));
            }
            return results;
        } finally {
            executor.shutdownNow();
        }
    }

    public static List<Integer> statusesOf(List<MockHttpServletResponse> responses) {
        return responses.stream().map(MockHttpServletResponse::getStatus).sorted().toList();
    }

    private static <T> T getOrRethrow(Future<T> pendingResult) throws Exception {
        try {
            return pendingResult.get();
        } catch (ExecutionException failure) {
            throw new AssertionError("A concurrent task failed", failure.getCause());
        }
    }
}
