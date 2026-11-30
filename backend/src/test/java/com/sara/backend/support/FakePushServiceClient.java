package com.sara.backend.support;

import com.sara.backend.notifications.push.PushDeliveryResult;
import com.sara.backend.notifications.push.PushServiceClient;
import com.sara.backend.notifications.push.PushTarget;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;

public class FakePushServiceClient implements PushServiceClient {

    public static final int CREATED = 201;

    public record SentPush(PushTarget target, byte[] payload, boolean transactionActive) {
    }

    private final List<SentPush> sentPushes = new CopyOnWriteArrayList<>();
    private final Map<String, Function<PushTarget, PushDeliveryResult>> answersByEndpoint = new HashMap<>();

    public void answer(String endpoint, Function<PushTarget, PushDeliveryResult> answer) {
        answersByEndpoint.put(endpoint, answer);
    }

    @Override
    public PushDeliveryResult send(PushTarget target, byte[] payload) {
        sentPushes.add(new SentPush(target, payload, TransactionSynchronizationManager.isActualTransactionActive()));
        return answersByEndpoint
                .getOrDefault(target.endpoint(),
                        sentTarget -> PushDeliveryResult.answered(PushDeliveryResult.Outcome.DELIVERED, CREATED))
                .apply(target);
    }

    public List<SentPush> sentPushes() {
        return List.copyOf(sentPushes);
    }

    public List<String> sentEndpoints() {
        return sentPushes.stream().map(sentPush -> sentPush.target().endpoint()).toList();
    }
}
