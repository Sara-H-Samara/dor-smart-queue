package com.sara.backend.notifications.push;

import com.zerodeplibs.webpush.PushSubscription;
import com.zerodeplibs.webpush.httpclient.StandardHttpClientRequestPreparer;

import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.concurrent.TimeUnit;

public class ZerodepPushServiceClient implements PushServiceClient, AutoCloseable {

    static final int MESSAGE_TIME_TO_LIVE_MINUTES = 10;
    static final int VAPID_JWT_LIFETIME_MINUTES = 10;

    private final HttpClient httpClient;
    private final VapidCredentials vapidCredentials;
    private final Duration requestTimeout;
    private final PushResponseClassifier pushResponseClassifier;

    public ZerodepPushServiceClient(
            HttpClient httpClient,
            VapidCredentials vapidCredentials,
            Duration requestTimeout,
            PushResponseClassifier pushResponseClassifier) {
        this.httpClient = httpClient;
        this.vapidCredentials = vapidCredentials;
        this.requestTimeout = requestTimeout;
        this.pushResponseClassifier = pushResponseClassifier;
    }

    @Override
    public PushDeliveryResult send(PushTarget target, byte[] payload) {
        HttpRequest request = StandardHttpClientRequestPreparer.getBuilder()
                .pushSubscription(toZerodepSubscription(target))
                .vapidJWTExpiresAfter(VAPID_JWT_LIFETIME_MINUTES, TimeUnit.MINUTES)
                .vapidJWTSubject(vapidCredentials.subject())
                .pushMessage(payload)
                .ttl(MESSAGE_TIME_TO_LIVE_MINUTES, TimeUnit.MINUTES)
                .urgencyHigh()
                .build(vapidCredentials.keyPair())
                .toRequestBuilder()
                .timeout(requestTimeout)
                .build();
        try {
            HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
            return pushResponseClassifier.classify(response.statusCode());
        } catch (HttpTimeoutException timeout) {
            return PushDeliveryResult.timedOut();
        } catch (IOException networkFailure) {
            return PushDeliveryResult.networkFailed();
        } catch (InterruptedException interruption) {
            Thread.currentThread().interrupt();
            return PushDeliveryResult.networkFailed();
        }
    }

    @Override
    public void close() {
        httpClient.close();
    }

    private PushSubscription toZerodepSubscription(PushTarget target) {
        PushSubscription.Keys keys = new PushSubscription.Keys();
        keys.setP256dh(target.p256dhKey());
        keys.setAuth(target.authKey());
        PushSubscription subscription = new PushSubscription();
        subscription.setEndpoint(target.endpoint());
        subscription.setKeys(keys);
        return subscription;
    }
}
