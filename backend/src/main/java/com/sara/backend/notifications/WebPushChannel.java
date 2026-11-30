package com.sara.backend.notifications;

import com.sara.backend.entities.TicketStatus;
import com.sara.backend.notifications.push.PushDeliveryResult;
import com.sara.backend.notifications.push.PushServiceClient;
import com.sara.backend.notifications.push.PushTarget;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.services.PushEndpointPolicy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDateTime;
import java.util.List;

public class WebPushChannel implements NotificationChannel, AutoCloseable {

    private static final Logger LOGGER = LoggerFactory.getLogger(WebPushChannel.class);

    private final PushServiceClient pushServiceClient;
    private final PushSubscriptionRepository pushSubscriptionRepository;
    private final TicketRepository ticketRepository;
    private final PushEndpointPolicy pushEndpointPolicy;
    private final TransactionTemplate transactionTemplate;
    private final JsonMapper jsonMapper;

    public WebPushChannel(
            PushServiceClient pushServiceClient,
            PushSubscriptionRepository pushSubscriptionRepository,
            TicketRepository ticketRepository,
            PushEndpointPolicy pushEndpointPolicy,
            PlatformTransactionManager transactionManager,
            JsonMapper jsonMapper) {
        this.pushServiceClient = pushServiceClient;
        this.pushSubscriptionRepository = pushSubscriptionRepository;
        this.ticketRepository = ticketRepository;
        this.pushEndpointPolicy = pushEndpointPolicy;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.jsonMapper = jsonMapper;
    }

    @Override
    public void notifyTurnNear(TurnBecameNearEvent event) {
        List<PushTarget> targets = transactionTemplate.execute(transactionStatus -> findTargetsIfStillWaiting(event));
        if (targets == null || targets.isEmpty()) {
            return;
        }
        byte[] payload = jsonMapper.writeValueAsBytes(new TurnNearPayload(event.ticketCode(), event.serviceName()));
        for (PushTarget target : targets) {
            sendAndRecordResult(target, payload);
        }
    }

    @Override
    public void close() throws Exception {
        if (pushServiceClient instanceof AutoCloseable closeableClient) {
            closeableClient.close();
        }
    }

    private List<PushTarget> findTargetsIfStillWaiting(TurnBecameNearEvent event) {
        boolean stillWaiting = ticketRepository.findStatusById(event.ticketId())
                .filter(status -> status == TicketStatus.WAITING)
                .isPresent();
        if (!stillWaiting) {
            LOGGER.info("Ticket {} is no longer waiting; turn-near alert not sent.", event.ticketId());
            return List.of();
        }
        return pushSubscriptionRepository.findTargetsByUserId(event.studentId());
    }

    private void sendAndRecordResult(PushTarget target, byte[] payload) {
        try {
            if (!pushEndpointPolicy.isAllowed(target.endpoint())) {
                deleteUnlessSavedAgain(target);
                LOGGER.warn("Push subscription {} is not on the allowlist and was deleted.", target.subscriptionId());
                return;
            }
            recordResult(target, pushServiceClient.send(target, payload));
        } catch (RuntimeException sendFailure) {
            LOGGER.warn("Push to subscription {} failed with {}.",
                    target.subscriptionId(), sendFailure.getClass().getSimpleName());
        }
    }

    private void recordResult(PushTarget target, PushDeliveryResult result) {
        switch (result.outcome()) {
            case DELIVERED -> transactionTemplate.executeWithoutResult(transactionStatus ->
                    pushSubscriptionRepository.updateLastSuccessAt(target.subscriptionId(), LocalDateTime.now()));
            case SUBSCRIPTION_GONE -> deleteUnlessSavedAgain(target);
            case REJECTED, TIMED_OUT, NETWORK_FAILED -> {
            }
        }
        LOGGER.info("Push to subscription {} ended with {} (status {}).",
                target.subscriptionId(), result.outcome(), result.statusCode());
    }

    private void deleteUnlessSavedAgain(PushTarget target) {
        transactionTemplate.executeWithoutResult(transactionStatus -> pushSubscriptionRepository
                .deleteByIdAndRegisteredAt(target.subscriptionId(), target.registeredAt()));
    }

    private record TurnNearPayload(String ticketCode, String serviceName) {
    }
}
