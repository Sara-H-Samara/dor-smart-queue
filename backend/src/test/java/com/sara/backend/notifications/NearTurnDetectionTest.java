package com.sara.backend.notifications;

import com.jayway.jsonpath.JsonPath;
import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketDistance;
import com.sara.backend.entities.TicketStatus;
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

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;

import static com.sara.backend.support.PushSubscriptionTestData.saveSubscriptionFor;
import static com.sara.backend.support.SimultaneousRequests.runAtTheSameTime;
import static com.sara.backend.support.SimultaneousRequests.statusesOf;
import static com.sara.backend.support.TicketTestHelper.fcmEndpoint;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Detecting that a turn became near")
class NearTurnDetectionTest {

    private static final String WAITING_STUDENT_EMAIL = "waiting@example.com";
    private static final String SUBSCRIBER_EMAIL = "subscriber@example.com";
    private static final int NO_CONTENT = 204;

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
    private RecordedTurnBecameNearEvents recordedTurnBecameNearEvents;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private TicketTestHelper testHelper;
    private ServiceType registration;
    private Counter deskOne;
    private String staffToken;
    private String adminToken;

    @BeforeEach
    void resetDatabaseWithOneOpenDesk() throws Exception {
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        registration = testHelper.createActiveService("Registration", "R");
        deskOne = testHelper.createCounter("Desk 1", registration);
        staffToken = testHelper.loginAsNewStaff();
        adminToken = testHelper.loginAsAdmin();
        testHelper.createUserInDatabase("Waiting Student", WAITING_STUDENT_EMAIL, Role.STUDENT);
        saveSubscriptionOfStudent(WAITING_STUDENT_EMAIL);
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        recordedTurnBecameNearEvents.clear();
    }

    @AfterEach
    void deleteAllTickets() {
        ticketRepository.deleteAll();
    }

    @Test
    @DisplayName("Calling the next student claims the alert of a ticket that moves into the near zone")
    void callNext_ticketMovesIntoNearZone_claimsNearAlert() throws Exception {
        List<Ticket> tickets = createWaitingNearTickets(registration, 4);

        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(nearAlertClaimedAtOf(tickets.get(2)));
        assertEquals(1, nearEventCountFor(tickets.get(2)));
    }

    @Test
    @DisplayName("Calling the next student leaves a ticket outside the near zone unclaimed")
    void callNext_ticketStillOutsideNearZone_leavesNearAlertUnclaimed() throws Exception {
        List<Ticket> tickets = createWaitingNearTickets(registration, 4);

        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(tickets.get(3)));
        assertEquals(0, nearEventCountFor(tickets.get(3)));
    }

    @Test
    @DisplayName("A ticket that stays in the near zone gets only one event")
    void callNext_twiceInsideNearZone_publishesOneTurnBecameNearEvent() throws Exception {
        List<Ticket> tickets = createWaitingNearTickets(registration, 4);

        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isOk());
        testHelper.markDone(staffToken, tickets.get(0).getId()).andExpect(status().isOk());
        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertEquals(1, nearEventCountFor(tickets.get(2)));
        assertEquals(1, nearEventCountFor(tickets.get(3)));
    }

    @Test
    @DisplayName("Cancelling a ticket claims the alert of the ticket that moves into the near zone")
    void cancelTicket_personAheadLeaves_claimsTicketBehind() throws Exception {
        String leavingStudentToken = testHelper.registerStudentAndLogin("leaving@example.com");
        testHelper.createTicketForRegisteredStudent("leaving@example.com", registration, 1, TicketStatus.WAITING);
        createWaitingTicket(registration, 2);
        Ticket ticketBehind = createWaitingTicket(registration, 3);

        testHelper.cancelMyTicket(leavingStudentToken).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(nearAlertClaimedAtOf(ticketBehind));
        assertEquals(1, nearEventCountFor(ticketBehind));
    }

    @Test
    @DisplayName("A ticket taken in an empty queue is claimed at once with the ticket, student and service")
    void takeTicket_withEmptyQueue_claimsNearAlertAndPublishesEvent() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin("joining@example.com");
        saveSubscriptionOfStudent("joining@example.com");

        String responseBody = testHelper.takeTicket(studentToken, registration.getId())
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        Long ticketId = ((Number) JsonPath.read(responseBody, "$.id")).longValue();
        Long studentId = userRepository.findByEmail("joining@example.com").orElseThrow().getId();
        assertNotNull(ticketRepository.findById(ticketId).orElseThrow().getNearAlertClaimedAt());
        assertEquals(
                List.of(new TurnBecameNearEvent(ticketId, studentId, "R-001", "Registration")),
                recordedTurnBecameNearEvents.all());
    }

    @Test
    @DisplayName("A far student who joins with six people ahead is claimed")
    void takeTicket_farWithSixAhead_claimsNearAlert() throws Exception {
        createWaitingNearTickets(registration, 6);
        String studentToken = testHelper.registerStudentAndLogin("joining@example.com");
        saveSubscriptionOfStudent("joining@example.com");

        Long ticketId = takeTicketAndReadId(studentToken, TicketDistance.FAR);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(ticketRepository.findById(ticketId).orElseThrow().getNearAlertClaimedAt());
    }

    @Test
    @DisplayName("A far student who joins with seven people ahead is not claimed")
    void takeTicket_farWithSevenAhead_leavesNearAlertUnclaimed() throws Exception {
        createWaitingNearTickets(registration, 7);
        String studentToken = testHelper.registerStudentAndLogin("joining@example.com");
        saveSubscriptionOfStudent("joining@example.com");

        Long ticketId = takeTicketAndReadId(studentToken, TicketDistance.FAR);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(ticketRepository.findById(ticketId).orElseThrow().getNearAlertClaimedAt());
    }

    @Test
    @DisplayName("Marking a called ticket done does not move a waiting ticket into the near zone")
    void markDone_withCalledTicket_leavesTicketOutsideNearZoneUnclaimed() throws Exception {
        Ticket calledTicket = testHelper.createCalledTicketForRegisteredStudent(
                WAITING_STUDENT_EMAIL, registration, 1, deskOne);
        createWaitingTicket(registration, 2);
        createWaitingTicket(registration, 3);
        Ticket ticketOutsideNearZone = createWaitingTicket(registration, 4);

        testHelper.markDone(staffToken, calledTicket.getId()).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(ticketOutsideNearZone));
    }

    @Test
    @DisplayName("Opening a second counter claims tickets in the wider near zone")
    void updateCounterActive_openingSecondCounter_claimsTicketsInWiderZone() throws Exception {
        Counter deskTwo = testHelper.createInactiveCounter("Desk 2", registration);
        List<Ticket> tickets = createWaitingNearTickets(registration, 4);

        testHelper.updateCounterActive(adminToken, deskTwo.getId(), true).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(nearAlertClaimedAtOf(tickets.get(2)));
        assertNull(nearAlertClaimedAtOf(tickets.get(3)));
    }

    @Test
    @DisplayName("Closing the last counter claims nothing")
    void updateCounterActive_closingLastCounter_claimsNothing() throws Exception {
        List<Ticket> tickets = createWaitingNearTickets(registration, 2);

        testHelper.updateCounterActive(adminToken, deskOne.getId(), false).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(tickets.get(0)));
        assertEquals(List.of(), recordedTurnBecameNearEvents.all());
    }

    @Test
    @DisplayName("Moving a counter to another service claims near tickets of that service")
    void updateCounter_movedToService_claimsTicketsOfNewService() throws Exception {
        ServiceType advising = testHelper.createActiveService("Advising", "A");
        Counter deskTwo = testHelper.createCounter("Desk 2", registration);
        List<Ticket> advisingTickets = createWaitingNearTickets(advising, 3);

        testHelper.updateCounter(adminToken, deskTwo.getId(), "Desk 2", advising.getId())
                .andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(nearAlertClaimedAtOf(advisingTickets.get(1)));
        assertNull(nearAlertClaimedAtOf(advisingTickets.get(2)));
    }

    @Test
    @DisplayName("Reactivating a service claims its near tickets")
    void updateServiceActive_reactivated_claimsNearTickets() throws Exception {
        ServiceType advising = testHelper.createInactiveService("Advising", "A");
        testHelper.createCounter("Desk 2", advising);
        List<Ticket> advisingTickets = createWaitingNearTickets(advising, 2);

        testHelper.updateServiceActive(adminToken, advising.getId(), true).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(nearAlertClaimedAtOf(advisingTickets.get(1)));
    }

    @Test
    @DisplayName("Claimed tickets match turnIsNear for every distance and position")
    void detectNearTurns_forEveryDistanceAndPosition_matchesTurnIsNearOfActiveTicket() throws Exception {
        List<TicketDistance> distancesInQueueOrder = List.of(
                TicketDistance.NEAR, TicketDistance.FAR, TicketDistance.MEDIUM,
                TicketDistance.NEAR, TicketDistance.MEDIUM, TicketDistance.FAR,
                TicketDistance.FAR, TicketDistance.FAR, TicketDistance.FAR);
        List<String> studentTokens = new ArrayList<>();
        List<Ticket> tickets = new ArrayList<>();
        for (int position = 0; position < distancesInQueueOrder.size(); position++) {
            String email = "student" + position + "@example.com";
            studentTokens.add(testHelper.registerStudentAndLogin(email));
            saveSubscriptionOfStudent(email);
            tickets.add(testHelper.createWaitingTicketWithDistance(
                    email, registration, position + 1, distancesInQueueOrder.get(position)));
        }

        testHelper.updateCounterActive(adminToken, deskOne.getId(), true).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        for (int position = 0; position < tickets.size(); position++) {
            String responseBody = testHelper.getMyActiveTicket(studentTokens.get(position))
                    .andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsString();
            boolean turnIsNear = JsonPath.read(responseBody, "$.turnIsNear");
            assertEquals(turnIsNear, nearAlertClaimedAtOf(tickets.get(position)) != null,
                    "Ticket at position " + position);
        }
    }

    @Test
    @DisplayName("A student without alerts who joins an empty queue is not claimed")
    void takeTicket_withoutSubscription_leavesNearAlertUnclaimed() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);

        Long ticketId = takeTicketAndReadId(studentToken, TicketDistance.NEAR);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(ticketRepository.findById(ticketId).orElseThrow().getNearAlertClaimedAt());
        assertEquals(List.of(), recordedTurnBecameNearEvents.all());
    }

    @Test
    @DisplayName("Turning alerts on while the turn is already near gives one alert")
    void saveSubscription_whileTicketAlreadyNear_publishesOneEvent() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        Long ticketId = takeTicketAndReadId(studentToken, TicketDistance.NEAR);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        testHelper.subscribeToPush(studentToken, fcmEndpoint("subscriber-device")).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNotNull(ticketRepository.findById(ticketId).orElseThrow().getNearAlertClaimedAt());
        assertEquals(1, recordedTurnBecameNearEvents.countFor(ticketId));
    }

    @Test
    @DisplayName("Saving the same device again gives no second alert")
    void saveSubscription_sameEndpointAgain_publishesNoSecondEvent() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        Long ticketId = takeTicketAndReadId(studentToken, TicketDistance.NEAR);
        testHelper.subscribeToPush(studentToken, fcmEndpoint("subscriber-device")).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        testHelper.subscribeToPush(studentToken, fcmEndpoint("subscriber-device")).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertEquals(1, recordedTurnBecameNearEvents.countFor(ticketId));
    }

    @Test
    @DisplayName("Two devices saved at the same time give one alert")
    void saveSubscription_twoDevicesAtOnce_publishesOneEvent() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        Long ticketId = takeTicketAndReadId(studentToken, TicketDistance.NEAR);
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        List<Callable<MockHttpServletResponse>> saveRequests = List.of(
                () -> testHelper.subscribeToPush(studentToken, fcmEndpoint("phone")).andReturn().getResponse(),
                () -> testHelper.subscribeToPush(studentToken, fcmEndpoint("laptop")).andReturn().getResponse());

        List<MockHttpServletResponse> responses = runAtTheSameTime(saveRequests);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertEquals(List.of(NO_CONTENT, NO_CONTENT), statusesOf(responses));
        assertEquals(1, recordedTurnBecameNearEvents.countFor(ticketId));
    }

    @Test
    @DisplayName("Turning alerts on for a called ticket claims nothing")
    void saveSubscription_ticketCalled_claimsNothing() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        Ticket calledTicket = testHelper.createCalledTicketForRegisteredStudent(
                SUBSCRIBER_EMAIL, registration, 1, deskOne);

        testHelper.subscribeToPush(studentToken, fcmEndpoint("subscriber-device")).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(calledTicket));
        assertEquals(List.of(), recordedTurnBecameNearEvents.all());
    }

    @Test
    @DisplayName("Turning alerts on outside the near zone claims nothing")
    void saveSubscription_ticketOutsideNearZone_claimsNothing() throws Exception {
        createWaitingNearTickets(registration, 2);
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        Ticket ticketOutsideNearZone = testHelper.createWaitingTicketWithDistance(
                SUBSCRIBER_EMAIL, registration, 3, TicketDistance.NEAR);

        testHelper.subscribeToPush(studentToken, fcmEndpoint("subscriber-device")).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(ticketOutsideNearZone));
        assertEquals(0, nearEventCountFor(ticketOutsideNearZone));
    }

    @Test
    @DisplayName("Turning alerts on while no counter is open claims nothing")
    void saveSubscription_noOpenCounter_claimsNothing() throws Exception {
        testHelper.updateCounterActive(adminToken, deskOne.getId(), false).andExpect(status().isOk());
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        Ticket waitingTicket = testHelper.createWaitingTicketWithDistance(
                SUBSCRIBER_EMAIL, registration, 1, TicketDistance.NEAR);
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        testHelper.subscribeToPush(studentToken, fcmEndpoint("subscriber-device")).andExpect(status().isNoContent());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(waitingTicket));
    }

    @Test
    @DisplayName("A rejected subscription save starts no check")
    void saveSubscription_invalidKeys_triggersNoClaim() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin(SUBSCRIBER_EMAIL);
        saveSubscriptionOfStudent(SUBSCRIBER_EMAIL);
        Ticket nearUnclaimedTicket = testHelper.createWaitingTicketWithDistance(
                SUBSCRIBER_EMAIL, registration, 1, TicketDistance.NEAR);

        testHelper.subscribeToPushWithKeys(studentToken, fcmEndpoint("other-device"), "bad", "bad")
                .andExpect(status().isBadRequest());
        recordedTurnBecameNearEvents.awaitQueuedDetections();

        assertNull(nearAlertClaimedAtOf(nearUnclaimedTicket));
    }

    private void saveSubscriptionOfStudent(String email) {
        saveSubscriptionFor(transactionManager, pushSubscriptionRepository,
                userRepository.findByEmail(email).orElseThrow().getId());
    }

    private List<Ticket> createWaitingNearTickets(ServiceType service, int count) {
        List<Ticket> tickets = new ArrayList<>();
        for (int number = 1; number <= count; number++) {
            tickets.add(createWaitingTicket(service, number));
        }
        return tickets;
    }

    private Ticket createWaitingTicket(ServiceType service, int number) {
        return testHelper.createWaitingTicketWithDistance(
                WAITING_STUDENT_EMAIL, service, number, TicketDistance.NEAR);
    }

    private Long takeTicketAndReadId(String studentToken, TicketDistance distance) throws Exception {
        String responseBody = testHelper.takeTicketWithDistance(studentToken, registration.getId(), distance)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(responseBody, "$.id")).longValue();
    }

    private LocalDateTime nearAlertClaimedAtOf(Ticket ticket) {
        return ticketRepository.findById(ticket.getId()).orElseThrow().getNearAlertClaimedAt();
    }

    private long nearEventCountFor(Ticket ticket) {
        return recordedTurnBecameNearEvents.countFor(ticket.getId());
    }
}
