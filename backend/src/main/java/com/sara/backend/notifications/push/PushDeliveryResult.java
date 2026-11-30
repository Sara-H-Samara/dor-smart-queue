package com.sara.backend.notifications.push;

public record PushDeliveryResult(Outcome outcome, Integer statusCode) {

    public enum Outcome {
        DELIVERED,
        SUBSCRIPTION_GONE,
        REJECTED,
        TIMED_OUT,
        NETWORK_FAILED
    }

    public static PushDeliveryResult answered(Outcome outcome, int statusCode) {
        return new PushDeliveryResult(outcome, statusCode);
    }

    public static PushDeliveryResult timedOut() {
        return new PushDeliveryResult(Outcome.TIMED_OUT, null);
    }

    public static PushDeliveryResult networkFailed() {
        return new PushDeliveryResult(Outcome.NETWORK_FAILED, null);
    }
}
