package com.sara.backend.services;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Automatic no-show scheduler")
class AutoNoShowSchedulerTest {

    private static final String STUDENT_EMAIL = "a@example.com";
    private static final int ONE_SECOND_INTERVAL = 1;
    private static final long WAIT_FOR_SCHEDULER_MILLIS = 5000;
    private static final long POLL_PAUSE_MILLIS = 100;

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
    private AutoNoShowService autoNoShowService;

    @Autowired
    private ApplicationContext applicationContext;

    private TicketTestHelper testHelper;
    private ServiceType registration;
    private Counter deskOne;

    @BeforeEach
    void resetDatabaseWithOneStudentAndCounter() throws Exception {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        registration = testHelper.createActiveService("Registration", "R");
        deskOne = testHelper.createCounter("Desk 1", registration);
        testHelper.registerStudentAndLogin(STUDENT_EMAIL);
    }

    @AfterEach
    void deleteAllTickets() {
        ticketRepository.deleteAll();
    }

    @Test
    @DisplayName("The scheduler is not started in the test profile")
    void schedulerBean_inTestProfile_isNotCreated() {
        assertNull(applicationContext.getBeanProvider(AutoNoShowScheduler.class).getIfAvailable());
    }

    @Test
    @DisplayName("A running scheduler turns an expired called ticket into a no-show by itself")
    void startCheckingExpiredTickets_withExpiredCalledTicket_marksItNoShowWithinSeconds() throws Exception {
        Ticket expired = testHelper.createCalledTicketCalledAtForRegisteredStudent(
                STUDENT_EMAIL, registration, 1, deskOne, LocalDateTime.now().minusMinutes(3));
        AutoNoShowScheduler scheduler = new AutoNoShowScheduler(autoNoShowService, ONE_SECOND_INTERVAL);

        scheduler.startCheckingExpiredTickets();
        try {
            assertEquals(TicketStatus.NO_SHOW, awaitStatus(expired, TicketStatus.NO_SHOW));
        } finally {
            scheduler.stopCheckingExpiredTickets();
        }
    }

    @Test
    @DisplayName("A failing check does not stop the next checks")
    void startCheckingExpiredTickets_whenOneCheckFails_keepsChecking() throws Exception {
        AtomicInteger checkCount = new AtomicInteger();
        CountDownLatch secondCheck = new CountDownLatch(2);
        AutoNoShowService failingOnFirstCheck = checkTime -> {
            secondCheck.countDown();
            if (checkCount.incrementAndGet() == 1) {
                throw new IllegalStateException("Simulated failure");
            }
            return 0;
        };
        AutoNoShowScheduler scheduler = new AutoNoShowScheduler(failingOnFirstCheck, ONE_SECOND_INTERVAL);

        scheduler.startCheckingExpiredTickets();
        try {
            assertTrue(secondCheck.await(WAIT_FOR_SCHEDULER_MILLIS, TimeUnit.MILLISECONDS));
        } finally {
            scheduler.stopCheckingExpiredTickets();
        }
    }

    private TicketStatus awaitStatus(Ticket ticket, TicketStatus expectedStatus) throws InterruptedException {
        long deadline = System.currentTimeMillis() + WAIT_FOR_SCHEDULER_MILLIS;
        TicketStatus currentStatus = ticketRepository.findById(ticket.getId()).orElseThrow().getStatus();
        while (currentStatus != expectedStatus && System.currentTimeMillis() < deadline) {
            Thread.sleep(POLL_PAUSE_MILLIS);
            currentStatus = ticketRepository.findById(ticket.getId()).orElseThrow().getStatus();
        }
        return currentStatus;
    }
}
