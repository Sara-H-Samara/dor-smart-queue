package com.sara.backend.services;

import com.sara.backend.dtos.requests.PushSubscriptionRemoveRequest;
import com.sara.backend.dtos.requests.PushSubscriptionRequest;

public interface PushSubscriptionService {

    void saveSubscription(String email, PushSubscriptionRequest request);

    void removeSubscription(String email, PushSubscriptionRemoveRequest request);

    void removeAllSubscriptionsOfUser(Long userId);
}
