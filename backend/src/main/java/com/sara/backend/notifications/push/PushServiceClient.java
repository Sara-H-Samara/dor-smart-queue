package com.sara.backend.notifications.push;

public interface PushServiceClient {

    PushDeliveryResult send(PushTarget target, byte[] payload);
}
