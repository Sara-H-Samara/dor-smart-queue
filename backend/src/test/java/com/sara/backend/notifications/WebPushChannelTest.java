package com.sara.backend.notifications;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.PushSubscription;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.notifications.push.PushDeliveryResult;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.services.PushEndpointPolicy;
import com.sara.backend.support.FakePushServiceClient;
import com.sara.backend.support.RecordedTurnBecameNearEvents;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static com.sara.backend.support.TicketTestHelper.VALID_AUTH_SECRET;
import static com.sara.backend.support.TicketTestHelper.VALID_P256DH_KEY;
import static com.sara.backend.support.TicketTestHelper.fcmEndpoint;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@ExtendWith(OutputCaptureExtension.class)
@DisplayName("Sending a turn-near alert with Web Push")
class WebPushChannelTest {

    private static final String STUDENT_EMAIL = "student@example.com";
    private static final int GONE = 410;
    private static final int NOT_FOUND = 404;
    private static final int TOO_MANY_REQUESTS = 429;
    private static final int SERVER_ERROR = 500;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CounterRepository counterRepository;

    @Autowired
    private ServiceTypeRepository serviceTypeRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    @Autowired
    private PushEndpointPolicy pushEndpointPolicy;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private DataSeeder dataSeeder;

    @Autowired
    private RecordedTurnBecameNearEvents recordedTurnBecameNearEvents;

    private TicketTestHelper testHelper;
    private FakePushServiceClient fakePushServiceClient;
    private WebPushChannel webPushChannel;
    private String studentToken;
    private Ticket waitingTicket;
    private TurnBecameNearEvent turnBecameNearEvent;

    @BeforeEach
    void resetDatabaseWithOneWaitingStudent() throws Exception {
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        studentToken = testHelper.registerStudentAndLogin(STUDENT_EMAIL);
        ServiceType registration = testHelper.createActiveService("Registration", "R");
        waitingTicket = testHelper.createTicketForRegisteredStudent(
                STUDENT_EMAIL, registration, 1, TicketStatus.WAITING);
        Long studentId = userRepository.findByEmail(STUDENT_EMAIL).orElseThrow().getId();
        turnBecameNearEvent = new TurnBecameNearEvent(waitingTicket.getId(), studentId, "R-001", "Registration");
        fakePushServiceClient = new FakePushServiceClient();
        webPushChannel = new WebPushChannel(fakePushServiceClient, pushSubscriptionRepository, ticketRepository,
                pushEndpointPolicy, transactionManager, jsonMapper);
    }

    @Test
    void notifyTurnNear_withThreeDevices_sendsToAll() throws Exception {
        subscribeDevices("device-1", "device-2", "device-3");

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(Set.of(fcmEndpoint("device-1"), fcmEndpoint("device-2"), fcmEndpoint("device-3")),
                Set.copyOf(fakePushServiceClient.sentEndpoints()));
    }

    @Test
    void notifyTurnNear_payload_isTicketCodeAndServiceNameJson() throws Exception {
        subscribeDevices("device-1");

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals("{\"ticketCode\":\"R-001\",\"serviceName\":\"Registration\"}",
                new String(fakePushServiceClient.sentPushes().get(0).payload(), StandardCharsets.UTF_8));
    }

    @Test
    void notifyTurnNear_ticketNoLongerWaiting_sendsNothing() throws Exception {
        subscribeDevices("device-1");
        waitingTicket.setStatus(TicketStatus.CALLED);
        ticketRepository.save(waitingTicket);

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertTrue(fakePushServiceClient.sentPushes().isEmpty());
    }

    @Test
    void notifyTurnNear_firstDeviceFails_stillSendsToOthers() throws Exception {
        subscribeDevices("device-1", "device-2", "device-3");
        fakePushServiceClient.answer(fcmEndpoint("device-1"), target -> {
            throw new IllegalStateException("Sending failed on purpose.");
        });
        fakePushServiceClient.answer(fcmEndpoint("device-2"), target -> PushDeliveryResult.timedOut());

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(3, fakePushServiceClient.sentPushes().size());
        assertNotNull(subscriptionOf("device-3").getLastSuccessAt());
    }

    @Test
    void notifyTurnNear_gone410_deletesOnlyThatSubscription() throws Exception {
        subscribeDevices("device-1", "device-2");
        fakePushServiceClient.answer(fcmEndpoint("device-1"),
                target -> PushDeliveryResult.answered(PushDeliveryResult.Outcome.SUBSCRIPTION_GONE, GONE));

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(Set.of(fcmEndpoint("device-2")), savedEndpoints());
    }

    @Test
    void notifyTurnNear_404_deletesSubscription() throws Exception {
        subscribeDevices("device-1");
        fakePushServiceClient.answer(fcmEndpoint("device-1"),
                target -> PushDeliveryResult.answered(PushDeliveryResult.Outcome.SUBSCRIPTION_GONE, NOT_FOUND));

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(Set.of(), savedEndpoints());
    }

    @Test
    void notifyTurnNear_429And500_keepSubscriptions() throws Exception {
        subscribeDevices("device-1", "device-2");
        fakePushServiceClient.answer(fcmEndpoint("device-1"),
                target -> PushDeliveryResult.answered(PushDeliveryResult.Outcome.REJECTED, TOO_MANY_REQUESTS));
        fakePushServiceClient.answer(fcmEndpoint("device-2"),
                target -> PushDeliveryResult.answered(PushDeliveryResult.Outcome.REJECTED, SERVER_ERROR));

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(Set.of(fcmEndpoint("device-1"), fcmEndpoint("device-2")), savedEndpoints());
        assertNull(subscriptionOf("device-1").getLastSuccessAt());
    }

    @Test
    void notifyTurnNear_delivered_updatesLastSuccessAt() throws Exception {
        subscribeDevices("device-1");

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertNotNull(subscriptionOf("device-1").getLastSuccessAt());
    }

    @Test
    void notifyTurnNear_endpointNotAllowed_skipsAndDeletes() throws Exception {
        subscribeDevices("device-1");
        Long studentId = turnBecameNearEvent.studentId();
        new TransactionTemplate(transactionManager).executeWithoutResult(transactionStatus ->
                pushSubscriptionRepository.saveOrMoveSubscription(studentId, "https://attacker.com/device-2",
                        VALID_P256DH_KEY, VALID_AUTH_SECRET, LocalDateTime.now()));

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(List.of(fcmEndpoint("device-1")), fakePushServiceClient.sentEndpoints());
        assertEquals(Set.of(fcmEndpoint("device-1")), savedEndpoints());
    }

    @Test
    void notifyTurnNear_duringSend_holdsNoTransaction() throws Exception {
        subscribeDevices("device-1", "device-2");

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(2, fakePushServiceClient.sentPushes().size());
        assertTrue(fakePushServiceClient.sentPushes().stream()
                .noneMatch(FakePushServiceClient.SentPush::transactionActive));
    }

    @Test
    void notifyTurnNear_goneWhileStudentResubscribes_keepsFreshSubscription() throws Exception {
        subscribeDevices("device-1");
        fakePushServiceClient.answer(fcmEndpoint("device-1"), target -> {
            resubscribe("device-1");
            return PushDeliveryResult.answered(PushDeliveryResult.Outcome.SUBSCRIPTION_GONE, GONE);
        });

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        assertEquals(Set.of(fcmEndpoint("device-1")), savedEndpoints());
    }

    @Test
    void notifyTurnNear_withAnyResult_logsOnlyIdsAndStatus(CapturedOutput output) throws Exception {
        String secretDeviceToken = "secret-device-token-7d2e";
        subscribeDevices(secretDeviceToken, "device-2", "device-3");
        int outputLengthBefore = output.getAll().length();
        fakePushServiceClient.answer(fcmEndpoint(secretDeviceToken), target -> {
            throw new IllegalStateException("Failed for " + target.endpoint());
        });
        fakePushServiceClient.answer(fcmEndpoint("device-2"),
                target -> PushDeliveryResult.answered(PushDeliveryResult.Outcome.SUBSCRIPTION_GONE, GONE));

        webPushChannel.notifyTurnNear(turnBecameNearEvent);

        String outputOfSending = output.getAll().substring(outputLengthBefore);
        assertTrue(outputOfSending.contains("Push to subscription"), outputOfSending);
        assertFalse(outputOfSending.contains(secretDeviceToken));
        assertFalse(outputOfSending.contains("fcm.googleapis.com"));
        assertFalse(outputOfSending.contains(VALID_P256DH_KEY));
        assertFalse(outputOfSending.contains(VALID_AUTH_SECRET));
        assertFalse(outputOfSending.contains("Registration"));
    }

    private void subscribeDevices(String... deviceTokens) throws Exception {
        for (String deviceToken : deviceTokens) {
            testHelper.subscribeToPush(studentToken, fcmEndpoint(deviceToken)).andExpect(status().isNoContent());
        }
    }

    private void resubscribe(String deviceToken) {
        try {
            testHelper.subscribeToPush(studentToken, fcmEndpoint(deviceToken)).andExpect(status().isNoContent());
        } catch (Exception subscribeFailure) {
            throw new IllegalStateException(subscribeFailure);
        }
    }

    private Set<String> savedEndpoints() {
        return pushSubscriptionRepository.findAll().stream()
                .map(PushSubscription::getEndpoint)
                .collect(Collectors.toSet());
    }

    private PushSubscription subscriptionOf(String deviceToken) {
        Optional<PushSubscription> subscription = pushSubscriptionRepository.findAll().stream()
                .filter(savedSubscription -> savedSubscription.getEndpoint().equals(fcmEndpoint(deviceToken)))
                .findFirst();
        return subscription.orElseThrow();
    }
}
