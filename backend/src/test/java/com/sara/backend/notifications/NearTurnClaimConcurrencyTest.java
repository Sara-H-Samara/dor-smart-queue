package com.sara.backend.notifications;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketDistance;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.entities.User;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.support.RecordedTurnBecameNearEvents;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static com.sara.backend.support.PushSubscriptionTestData.saveSubscriptionFor;
import static com.sara.backend.support.SimultaneousRequests.runAtTheSameTime;
import static com.sara.backend.support.TicketTestHelper.fcmEndpoint;
import static com.sara.backend.support.SimultaneousRequests.statusesOf;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Claiming a near alert at the same time")
class NearTurnClaimConcurrencyTest {

    private static final int ROUNDS = 20;
    private static final int CALL_NEXT_ROUNDS = 5;
    private static final int CONNECTION_POOL_SIZE = 10;
    private static final int PARALLEL_CALLS = CONNECTION_POOL_SIZE + 2;
    private static final int WAITING_TICKET_COUNT = 30;
    private static final int OK = 200;
    private static final int NO_CONTENT = 204;
    private static final String SUBSCRIBER_EMAIL = "subscriber@example.com";
    private static final Duration MAXIMUM_CALL_NEXT_DURATION = Duration.ofSeconds(10);
    private static final String STUDENT_EMAIL = "student@example.com";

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
    private PasswordEncoder passwordEncoder;

    @Autowired
    private DataSeeder dataSeeder;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private RecordedTurnBecameNearEvents recordedTurnBecameNearEvents;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    private TicketTestHelper testHelper;
    private ServiceType registration;

    @BeforeEach
    void resetDatabaseWithOneStudent() throws Exception {
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        registration = testHelper.createActiveService("Registration", "R");
        User student = testHelper.createUserInDatabase("Student", STUDENT_EMAIL, Role.STUDENT);
        saveSubscriptionFor(transactionManager, pushSubscriptionRepository, student.getId());
        recordedTurnBecameNearEvents.clear();
    }

    @AfterEach
    void deleteAllTickets() {
        ticketRepository.deleteAll();
    }

    @Test
    @DisplayName("Many claims of one ticket at the same time succeed only once")
    void claimNearAlert_manyThreadsAtOnce_returnsOneOnlyOnce() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            ticketRepository.deleteAll();
            Ticket ticket = testHelper.createTicketForRegisteredStudent(
                    STUDENT_EMAIL, registration, 1, TicketStatus.WAITING);
            Callable<Integer> claimRequest = () -> new TransactionTemplate(transactionManager)
                    .execute(status -> ticketRepository.claimNearAlertForSubscribedStudent(
                            ticket.getId(), LocalDateTime.now()));

            List<Integer> claimResults = runAtTheSameTime(Collections.nCopies(PARALLEL_CALLS, claimRequest));

            assertEquals(1, claimResults.stream().mapToInt(Integer::intValue).sum());
        }
    }

    @Test
    @DisplayName("More parallel call-next requests than pool connections claim every near ticket")
    void callNext_moreParallelCallsThanPoolConnections_claimsExactlyTheNearWaitingTickets() throws Exception {
        String staffToken = testHelper.loginAsNewStaff();
        List<Counter> counters = new ArrayList<>();
        for (int counterNumber = 1; counterNumber <= PARALLEL_CALLS; counterNumber++) {
            counters.add(testHelper.createCounter("Desk " + counterNumber, registration));
        }
        int alertAtPeopleAhead = PARALLEL_CALLS;
        Set<Integer> expectedClaimedNumbers = IntStream
                .rangeClosed(PARALLEL_CALLS + 1, PARALLEL_CALLS + 1 + alertAtPeopleAhead)
                .boxed()
                .collect(Collectors.toSet());

        for (int round = 0; round < CALL_NEXT_ROUNDS; round++) {
            ticketRepository.deleteAll();
            for (int number = 1; number <= WAITING_TICKET_COUNT; number++) {
                testHelper.createWaitingTicketWithDistance(STUDENT_EMAIL, registration, number, TicketDistance.NEAR);
            }
            List<Callable<MockHttpServletResponse>> callNextRequests = counters.stream()
                    .<Callable<MockHttpServletResponse>>map(counter ->
                            () -> testHelper.callNext(staffToken, counter.getId()).andReturn().getResponse())
                    .toList();

            long roundStartNanos = System.nanoTime();
            List<MockHttpServletResponse> responses = runAtTheSameTime(callNextRequests);
            Duration callNextDuration = Duration.ofNanos(System.nanoTime() - roundStartNanos);
            recordedTurnBecameNearEvents.awaitQueuedDetections();

            assertEquals(Collections.nCopies(PARALLEL_CALLS, OK), statusesOf(responses));
            assertTrue(callNextDuration.compareTo(MAXIMUM_CALL_NEXT_DURATION) < 0,
                    "Parallel call-next took " + callNextDuration);
            assertEquals(expectedClaimedNumbers, claimedWaitingTicketNumbers());
        }
    }

    @Test
    @DisplayName("Calling next and saving a subscription at the same time give exactly one near event")
    void callNextAndSaveSubscription_atOnce_publishExactlyOneEvent() throws Exception {
        String staffToken = testHelper.loginAsNewStaff();
        Counter deskOne = testHelper.createCounter("Desk 1", registration);
        String subscriberToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);

        for (int round = 0; round < ROUNDS; round++) {
            recordedTurnBecameNearEvents.awaitQueuedDetections();
            ticketRepository.deleteAll();
            pushSubscriptionRepository.deleteAll();
            recordedTurnBecameNearEvents.clear();
            testHelper.createWaitingTicketWithDistance(STUDENT_EMAIL, registration, 1, TicketDistance.NEAR);
            testHelper.createWaitingTicketWithDistance(STUDENT_EMAIL, registration, 2, TicketDistance.NEAR);
            Ticket subscriberTicket = testHelper.createWaitingTicketWithDistance(
                    SUBSCRIBER_EMAIL, registration, 3, TicketDistance.NEAR);
            Callable<MockHttpServletResponse> callNextRequest =
                    () -> testHelper.callNext(staffToken, deskOne.getId()).andReturn().getResponse();
            Callable<MockHttpServletResponse> saveSubscriptionRequest = () -> testHelper
                    .subscribeToPush(subscriberToken, fcmEndpoint("subscriber-device"))
                    .andReturn().getResponse();

            List<MockHttpServletResponse> responses =
                    runAtTheSameTime(List.of(callNextRequest, saveSubscriptionRequest));
            recordedTurnBecameNearEvents.awaitQueuedDetections();

            assertEquals(List.of(OK, NO_CONTENT), statusesOf(responses));
            assertEquals(1, recordedTurnBecameNearEvents.countFor(subscriberTicket.getId()), "Round " + round);
        }
    }

    @Test
    @DisplayName("More parallel subscription saves than pool connections all succeed")
    void saveSubscription_moreParallelSavesThanPoolConnections_allSucceed() throws Exception {
        testHelper.createCounter("Desk 1", registration);
        List<Callable<MockHttpServletResponse>> saveSubscriptionRequests = new ArrayList<>();
        for (int studentNumber = 1; studentNumber <= PARALLEL_CALLS; studentNumber++) {
            String email = "saver" + studentNumber + "@example.com";
            String studentToken = testHelper.registerStudentAndLogin(email);
            testHelper.createWaitingTicketWithDistance(email, registration, studentNumber, TicketDistance.NEAR);
            String deviceToken = "saver-device-" + studentNumber;
            saveSubscriptionRequests.add(() -> testHelper
                    .subscribeToPush(studentToken, fcmEndpoint(deviceToken))
                    .andReturn().getResponse());
        }

        long startNanos = System.nanoTime();
        List<MockHttpServletResponse> responses = runAtTheSameTime(saveSubscriptionRequests);
        Duration saveDuration = Duration.ofNanos(System.nanoTime() - startNanos);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertEquals(Collections.nCopies(PARALLEL_CALLS, NO_CONTENT), statusesOf(responses));
        assertTrue(saveDuration.compareTo(MAXIMUM_CALL_NEXT_DURATION) < 0, "Parallel saves took " + saveDuration);
    }

    private Set<Integer> claimedWaitingTicketNumbers() {
        return ticketRepository.findAll().stream()
                .filter(ticket -> ticket.getStatus() == TicketStatus.WAITING)
                .filter(ticket -> ticket.getNearAlertClaimedAt() != null)
                .map(Ticket::getNumber)
                .collect(Collectors.toSet());
    }
}
