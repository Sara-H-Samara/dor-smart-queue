package com.sara.backend.notifications.push;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

@DisplayName("Push response classifier")
class PushResponseClassifierTest {

    private final PushResponseClassifier pushResponseClassifier = new PushResponseClassifier();

    @ParameterizedTest
    @CsvSource({
            "200, DELIVERED",
            "201, DELIVERED",
            "202, DELIVERED",
            "404, SUBSCRIPTION_GONE",
            "410, SUBSCRIPTION_GONE",
            "301, REJECTED",
            "307, REJECTED",
            "400, REJECTED",
            "403, REJECTED",
            "413, REJECTED",
            "429, REJECTED",
            "500, REJECTED",
            "503, REJECTED"
    })
    void classify_statusCode_returnsOutcome(int statusCode, PushDeliveryResult.Outcome expectedOutcome) {
        PushDeliveryResult result = pushResponseClassifier.classify(statusCode);

        assertEquals(expectedOutcome, result.outcome());
        assertEquals(statusCode, result.statusCode());
    }
}
