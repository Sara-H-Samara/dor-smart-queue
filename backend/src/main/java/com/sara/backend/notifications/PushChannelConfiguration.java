package com.sara.backend.notifications;

import com.sara.backend.notifications.push.PushResponseClassifier;
import com.sara.backend.notifications.push.VapidKeyLoader;
import com.sara.backend.notifications.push.VapidSettings;
import com.sara.backend.notifications.push.ZerodepPushServiceClient;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.services.PushEndpointPolicy;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;
import tools.jackson.databind.json.JsonMapper;

import java.net.http.HttpClient;
import java.time.Duration;

@Configuration
@EnableConfigurationProperties(VapidSettings.class)
public class PushChannelConfiguration {

    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);
    static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(10);

    @Bean
    public NotificationChannel notificationChannel(
            VapidKeyLoader vapidKeyLoader,
            PushResponseClassifier pushResponseClassifier,
            PushSubscriptionRepository pushSubscriptionRepository,
            TicketRepository ticketRepository,
            PushEndpointPolicy pushEndpointPolicy,
            PlatformTransactionManager transactionManager,
            JsonMapper jsonMapper) {
        return vapidKeyLoader.credentials()
                .<NotificationChannel>map(vapidCredentials -> new WebPushChannel(
                        new ZerodepPushServiceClient(
                                newPushHttpClient(), vapidCredentials, REQUEST_TIMEOUT, pushResponseClassifier),
                        pushSubscriptionRepository,
                        ticketRepository,
                        pushEndpointPolicy,
                        transactionManager,
                        jsonMapper))
                .orElseGet(LogOnlyChannel::new);
    }

    static HttpClient newPushHttpClient() {
        return HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NEVER)
                .connectTimeout(CONNECT_TIMEOUT)
                .build();
    }
}
