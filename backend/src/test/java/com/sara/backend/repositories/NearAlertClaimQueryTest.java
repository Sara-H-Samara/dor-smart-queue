package com.sara.backend.repositories;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.entities.User;
import com.sara.backend.support.RecordedTurnBecameNearEvents;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static com.sara.backend.support.PushSubscriptionTestData.saveSubscriptionFor;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Claiming a near alert")
class NearAlertClaimQueryTest {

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
    private PushSubscriptionRepository pushSubscriptionRepository;

    @Autowired
    private RecordedTurnBecameNearEvents recordedTurnBecameNearEvents;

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
    }

    @AfterEach
    void deleteAllTickets() {
        ticketRepository.deleteAll();
    }

    @Test
    void claimNearAlert_firstClaim_returnsOneAndStoresTime() {
        Ticket ticket = createTicket(TicketStatus.WAITING);

        assertEquals(1, claimInOwnTransaction(ticket));
        assertNotNull(ticketRepository.findById(ticket.getId()).orElseThrow().getNearAlertClaimedAt());
    }

    @Test
    void claimNearAlert_alreadyClaimed_returnsZero() {
        Ticket ticket = createTicket(TicketStatus.WAITING);
        claimInOwnTransaction(ticket);

        assertEquals(0, claimInOwnTransaction(ticket));
    }

    @Test
    void claimNearAlert_ticketNoLongerWaiting_returnsZero() {
        Ticket ticket = createTicket(TicketStatus.CANCELLED);

        assertEquals(0, claimInOwnTransaction(ticket));
    }

    @Test
    void claimNearAlert_studentWithoutSubscription_returnsZero() {
        Ticket ticket = createTicket(TicketStatus.WAITING);
        pushSubscriptionRepository.deleteAll();

        assertEquals(0, claimInOwnTransaction(ticket));
        assertNull(ticketRepository.findById(ticket.getId()).orElseThrow().getNearAlertClaimedAt());
    }

    @Test
    void claimNearAlert_studentWithSubscription_returnsOne() {
        Ticket ticket = createTicket(TicketStatus.WAITING);

        assertEquals(1, claimInOwnTransaction(ticket));
    }

    private Ticket createTicket(TicketStatus status) {
        return testHelper.createTicketForRegisteredStudent(STUDENT_EMAIL, registration, 1, status);
    }

    private int claimInOwnTransaction(Ticket ticket) {
        return new TransactionTemplate(transactionManager)
                .execute(status -> ticketRepository.claimNearAlertForSubscribedStudent(
                        ticket.getId(), LocalDateTime.now()));
    }
}
