package com.sara.backend.notifications.push;

import org.springframework.stereotype.Component;

@Component
public class PushResponseClassifier {

    private static final int NOT_FOUND = 404;
    private static final int GONE = 410;

    public PushDeliveryResult classify(int statusCode) {
        if (statusCode >= 200 && statusCode < 300) {
            return PushDeliveryResult.answered(PushDeliveryResult.Outcome.DELIVERED, statusCode);
        }
        if (statusCode == NOT_FOUND || statusCode == GONE) {
            return PushDeliveryResult.answered(PushDeliveryResult.Outcome.SUBSCRIPTION_GONE, statusCode);
        }
        return PushDeliveryResult.answered(PushDeliveryResult.Outcome.REJECTED, statusCode);
    }
}
