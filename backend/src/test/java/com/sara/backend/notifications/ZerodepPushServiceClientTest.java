package com.sara.backend.notifications;

import com.sara.backend.notifications.push.PushDeliveryResult;
import com.sara.backend.notifications.push.PushResponseClassifier;
import com.sara.backend.notifications.push.PushTarget;
import com.sara.backend.notifications.push.VapidCredentials;
import com.sara.backend.notifications.push.VapidKeyLoader;
import com.sara.backend.notifications.push.ZerodepPushServiceClient;
import com.sara.backend.support.Rfc8291TestDecryptor;
import com.sara.backend.support.VapidTestKeys;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("Web Push client against a local fake push service")
class ZerodepPushServiceClientTest {

    private static final Duration TEST_REQUEST_TIMEOUT = Duration.ofMillis(500);
    private static final long SLOW_SERVER_MAX_WAIT_SECONDS = 5;
    private static final int CREATED = 201;
    private static final int TEMPORARY_REDIRECT = 307;
    private static final byte[] PAYLOAD =
            "{\"ticketCode\":\"R-001\",\"serviceName\":\"Registration\"}".getBytes(StandardCharsets.UTF_8);

    private final CountDownLatch releaseSlowServer = new CountDownLatch(1);
    private final AtomicReference<CapturedRequest> capturedRequest = new AtomicReference<>();
    private final AtomicInteger redirectTargetHits = new AtomicInteger();

    private HttpServer fakePushService;
    private ExecutorService fakePushServiceThreads;
    private ZerodepPushServiceClient pushServiceClient;
    private VapidCredentials vapidCredentials;
    private ECPrivateKey userAgentPrivateKey;
    private byte[] userAgentPublicKey;
    private byte[] authSecret;

    private record CapturedRequest(String method, Headers headers, byte[] body) {
    }

    @BeforeEach
    void startFakePushServiceAndClient() throws Exception {
        fakePushServiceThreads = Executors.newCachedThreadPool();
        fakePushService = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        fakePushService.setExecutor(fakePushServiceThreads);
        fakePushService.createContext("/created", exchange -> captureAndAnswer(exchange, CREATED));
        fakePushService.createContext("/redirect", exchange -> {
            exchange.getResponseHeaders().add("Location", fakeEndpoint("/redirect-target"));
            captureAndAnswer(exchange, TEMPORARY_REDIRECT);
        });
        fakePushService.createContext("/redirect-target", exchange -> {
            redirectTargetHits.incrementAndGet();
            captureAndAnswer(exchange, CREATED);
        });
        fakePushService.createContext("/slow", exchange -> {
            awaitRelease();
            captureAndAnswer(exchange, CREATED);
        });
        fakePushService.start();

        vapidCredentials = new VapidKeyLoader(VapidTestKeys.generate().settings()).credentials().orElseThrow();
        pushServiceClient = new ZerodepPushServiceClient(
                PushChannelConfiguration.newPushHttpClient(),
                vapidCredentials,
                TEST_REQUEST_TIMEOUT,
                new PushResponseClassifier());

        KeyPairGenerator keyPairGenerator = KeyPairGenerator.getInstance("EC");
        keyPairGenerator.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair userAgentKeyPair = keyPairGenerator.generateKeyPair();
        userAgentPrivateKey = (ECPrivateKey) userAgentKeyPair.getPrivate();
        userAgentPublicKey = Rfc8291TestDecryptor.toUncompressedPoint((ECPublicKey) userAgentKeyPair.getPublic());
        authSecret = new byte[16];
        new SecureRandom().nextBytes(authSecret);
    }

    @AfterEach
    void stopFakePushServiceAndClient() {
        releaseSlowServer.countDown();
        pushServiceClient.close();
        fakePushService.stop(0);
        fakePushServiceThreads.shutdownNow();
    }

    @Test
    void send_toFakeServer_postsAes128gcmWithTtlUrgencyAndVapidHeaders() {
        PushDeliveryResult result = pushServiceClient.send(targetFor("/created"), PAYLOAD);

        assertEquals(PushDeliveryResult.Outcome.DELIVERED, result.outcome());
        assertEquals(CREATED, result.statusCode());
        CapturedRequest request = capturedRequest.get();
        assertEquals("POST", request.method());
        assertEquals("600", request.headers().getFirst("TTL"));
        assertEquals("high", request.headers().getFirst("Urgency"));
        assertEquals("aes128gcm", request.headers().getFirst("Content-Encoding"));
        String authorization = request.headers().getFirst("Authorization");
        assertTrue(authorization.startsWith("vapid t="), authorization);
        assertTrue(authorization.contains("k=" + vapidCredentials.publicKey()), authorization);
    }

    @Test
    void send_payload_decryptsWithSubscriptionKeys() throws Exception {
        pushServiceClient.send(targetFor("/created"), PAYLOAD);

        byte[] decryptedPayload = Rfc8291TestDecryptor.decrypt(
                capturedRequest.get().body(), userAgentPrivateKey, userAgentPublicKey, authSecret);
        assertArrayEquals(PAYLOAD, decryptedPayload);
    }

    @Test
    void send_whenServerRedirects_doesNotFollowAndReturnsRejected() {
        PushDeliveryResult result = pushServiceClient.send(targetFor("/redirect"), PAYLOAD);

        assertEquals(PushDeliveryResult.Outcome.REJECTED, result.outcome());
        assertEquals(TEMPORARY_REDIRECT, result.statusCode());
        assertEquals(0, redirectTargetHits.get());
    }

    @Test
    void send_whenServerDoesNotAnswer_returnsTimedOut() {
        PushDeliveryResult result = pushServiceClient.send(targetFor("/slow"), PAYLOAD);

        assertEquals(PushDeliveryResult.Outcome.TIMED_OUT, result.outcome());
    }

    @Test
    void send_whenConnectionRefused_returnsNetworkFailed() throws IOException {
        int closedPort;
        try (ServerSocket unusedSocket = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            closedPort = unusedSocket.getLocalPort();
        }
        PushTarget target = new PushTarget(1L, "http://127.0.0.1:" + closedPort + "/push",
                encode(userAgentPublicKey), encode(authSecret), LocalDateTime.now());

        PushDeliveryResult result = pushServiceClient.send(target, PAYLOAD);

        assertEquals(PushDeliveryResult.Outcome.NETWORK_FAILED, result.outcome());
    }

    @Test
    void newPushHttpClient_withDefaults_neverFollowsRedirectsAndHasConnectTimeout() {
        HttpClient pushHttpClient = PushChannelConfiguration.newPushHttpClient();

        assertEquals(HttpClient.Redirect.NEVER, pushHttpClient.followRedirects());
        assertEquals(Optional.of(PushChannelConfiguration.CONNECT_TIMEOUT), pushHttpClient.connectTimeout());
        pushHttpClient.close();
    }

    private PushTarget targetFor(String path) {
        return new PushTarget(1L, fakeEndpoint(path), encode(userAgentPublicKey), encode(authSecret),
                LocalDateTime.now());
    }

    private String fakeEndpoint(String path) {
        return "http://127.0.0.1:" + fakePushService.getAddress().getPort() + path;
    }

    private void captureAndAnswer(HttpExchange exchange, int statusCode) throws IOException {
        capturedRequest.set(new CapturedRequest(
                exchange.getRequestMethod(), exchange.getRequestHeaders(), exchange.getRequestBody().readAllBytes()));
        exchange.sendResponseHeaders(statusCode, -1);
        exchange.close();
    }

    private void awaitRelease() {
        try {
            releaseSlowServer.await(SLOW_SERVER_MAX_WAIT_SECONDS, TimeUnit.SECONDS);
        } catch (InterruptedException interruption) {
            Thread.currentThread().interrupt();
        }
    }

    private static String encode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
