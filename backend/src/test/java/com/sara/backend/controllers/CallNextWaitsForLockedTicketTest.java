package com.sara.backend.controllers;

import com.jayway.jsonpath.JsonPath;
import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.support.HeldTicketLock;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static com.sara.backend.support.PushSubscriptionTestData.saveSubscriptionFor;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Calling next while another transaction locks a waiting ticket")
class CallNextWaitsForLockedTicketTest {

    private static final String FIRST_STUDENT_EMAIL = "a@example.com";
    private static final String SECOND_STUDENT_EMAIL = "b@example.com";
    private static final int OK = 200;
    private static final long ANSWER_WAIT_SECONDS = 10;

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
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    private TicketTestHelper testHelper;
    private ServiceType registration;
    private Counter deskOne;
    private Counter deskTwo;
    private String staffToken;
    private final ExecutorService callNextThread = Executors.newSingleThreadExecutor();

    @BeforeEach
    void resetDatabaseWithTwoDesksAndTwoStudents() throws Exception {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        registration = testHelper.createActiveService("Registration", "R");
        deskOne = testHelper.createCounter("Desk 1", registration);
        deskTwo = testHelper.createCounter("Desk 2", registration);
        staffToken = testHelper.loginAsNewStaff();
        testHelper.registerStudentAndLogin(FIRST_STUDENT_EMAIL);
        testHelper.registerStudentAndLogin(SECOND_STUDENT_EMAIL);
        for (String studentEmail : List.of(FIRST_STUDENT_EMAIL, SECOND_STUDENT_EMAIL)) {
            saveSubscriptionFor(transactionManager, pushSubscriptionRepository,
                    userRepository.findByEmail(studentEmail).orElseThrow().getId());
        }
    }

    @AfterEach
    void stopCallNextThreadAndDeleteAllTickets() throws Exception {
        callNextThread.shutdownNow();
        callNextThread.awaitTermination(ANSWER_WAIT_SECONDS, TimeUnit.SECONDS);
        ticketRepository.deleteAll();
    }

    @Test
    void callNext_whileDetectionHoldsOnlyWaitingTicket_waitsAndCallsIt() throws Exception {
        Ticket onlyTicket = createWaitingTicket(FIRST_STUDENT_EMAIL, 1);

        MockHttpServletResponse response;
        try (HeldTicketLock heldTicketLock = HeldTicketLock.hold(transactionManager,
                () -> ticketRepository.claimNearAlertForSubscribedStudent(
                        onlyTicket.getId(), LocalDateTime.now()))) {
            Future<MockHttpServletResponse> pendingCallNext = startCallNext(deskOne);
            HeldTicketLock.awaitWaitingForLockOrDone(jdbcTemplate, pendingCallNext);
            heldTicketLock.releaseAndCommit();
            response = pendingCallNext.get(ANSWER_WAIT_SECONDS, TimeUnit.SECONDS);
        }

        assertEquals(OK, response.getStatus());
        assertEquals(onlyTicket.getId(), ticketIdOf(response));
    }

    @Test
    void callNext_whileFirstTicketIsLocked_callsFirstTicketNotSecond() throws Exception {
        Ticket firstTicket = createWaitingTicket(FIRST_STUDENT_EMAIL, 1);
        createWaitingTicket(SECOND_STUDENT_EMAIL, 2);

        MockHttpServletResponse response;
        try (HeldTicketLock heldTicketLock = HeldTicketLock.hold(transactionManager,
                () -> ticketRepository.claimNearAlertForSubscribedStudent(
                        firstTicket.getId(), LocalDateTime.now()))) {
            Future<MockHttpServletResponse> pendingCallNext = startCallNext(deskOne);
            HeldTicketLock.awaitWaitingForLockOrDone(jdbcTemplate, pendingCallNext);
            heldTicketLock.releaseAndCommit();
            response = pendingCallNext.get(ANSWER_WAIT_SECONDS, TimeUnit.SECONDS);
        }

        assertEquals(OK, response.getStatus());
        assertEquals(firstTicket.getId(), ticketIdOf(response));
    }

    @Test
    void callNext_whileOtherStaffCallsFirstTicket_getsSecondTicketAfterWaiting() throws Exception {
        Ticket firstTicket = createWaitingTicket(FIRST_STUDENT_EMAIL, 1);
        Ticket secondTicket = createWaitingTicket(SECOND_STUDENT_EMAIL, 2);

        MockHttpServletResponse response;
        boolean waitedForLock;
        try (HeldTicketLock heldTicketLock = HeldTicketLock.hold(transactionManager,
                () -> callTicketAtCounter(firstTicket.getId(), deskTwo))) {
            Future<MockHttpServletResponse> pendingCallNext = startCallNext(deskOne);
            waitedForLock = HeldTicketLock.awaitWaitingForLockOrDone(jdbcTemplate, pendingCallNext);
            heldTicketLock.releaseAndCommit();
            response = pendingCallNext.get(ANSWER_WAIT_SECONDS, TimeUnit.SECONDS);
        }

        assertTrue(waitedForLock, "call-next answered without waiting for the locked first ticket");
        assertEquals(OK, response.getStatus());
        assertEquals(secondTicket.getId(), ticketIdOf(response));
        assertEquals(TicketStatus.CALLED, ticketRepository.findById(firstTicket.getId()).orElseThrow().getStatus());
    }

    private void callTicketAtCounter(Long ticketId, Counter counter) {
        Ticket lockedTicket = ticketRepository.findByIdWithWriteLock(ticketId).orElseThrow();
        lockedTicket.setStatus(TicketStatus.CALLED);
        lockedTicket.setCounter(counter);
        lockedTicket.setCalledAt(LocalDateTime.now());
        ticketRepository.saveAndFlush(lockedTicket);
    }

    private Future<MockHttpServletResponse> startCallNext(Counter counter) {
        return callNextThread.submit(() -> testHelper.callNext(staffToken, counter.getId()).andReturn().getResponse());
    }

    private Ticket createWaitingTicket(String email, int number) {
        return testHelper.createTicketForRegisteredStudent(email, registration, number, TicketStatus.WAITING);
    }

    private long ticketIdOf(MockHttpServletResponse response) throws Exception {
        Number ticketId = JsonPath.read(response.getContentAsString(), "$.id");
        return ticketId.longValue();
    }
}
