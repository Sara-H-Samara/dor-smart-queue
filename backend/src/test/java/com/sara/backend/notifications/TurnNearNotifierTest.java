package com.sara.backend.notifications;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketDistance;
import com.sara.backend.entities.User;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.support.RecordedTurnBecameNearEvents;
import com.sara.backend.support.RecordingNotificationChannel;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;

import static com.sara.backend.support.PushSubscriptionTestData.saveSubscriptionFor;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Handing a turn-near event to the notification channel")
class TurnNearNotifierTest {

    private static final String WAITING_STUDENT_EMAIL = "waiting@example.com";
    private static final TurnBecameNearEvent TURN_NEAR_EVENT =
            new TurnBecameNearEvent(1L, 2L, "R-001", "Registration");
    private static final TurnBecameNearEvent CONTROL_EVENT =
            new TurnBecameNearEvent(3L, 4L, "R-002", "Registration");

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
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private RecordedTurnBecameNearEvents recordedTurnBecameNearEvents;

    @Autowired
    private RecordingNotificationChannel recordingNotificationChannel;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    private TransactionTemplate transactionTemplate;

    @BeforeEach
    void waitForEarlierWorkAndClearRecordings() throws Exception {
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        recordingNotificationChannel.awaitQueuedNotifications();
        recordingNotificationChannel.clear();
        transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Test
    void turnBecameNear_afterCommit_runsChannelOnPushSendThread() throws Exception {
        transactionTemplate.executeWithoutResult(transactionStatus -> eventPublisher.publishEvent(TURN_NEAR_EVENT));
        recordingNotificationChannel.awaitQueuedNotifications();

        List<RecordingNotificationChannel.RecordedNotification> notifications = recordingNotificationChannel.all();
        assertEquals(1, notifications.size());
        assertEquals(TURN_NEAR_EVENT, notifications.get(0).event());
        assertEquals(PushSendExecutor.THREAD_NAME, notifications.get(0).threadName());
    }

    @Test
    void turnBecameNear_rolledBack_sendsNothing() throws Exception {
        transactionTemplate.executeWithoutResult(transactionStatus -> {
            eventPublisher.publishEvent(TURN_NEAR_EVENT);
            transactionStatus.setRollbackOnly();
        });
        transactionTemplate.executeWithoutResult(transactionStatus -> eventPublisher.publishEvent(CONTROL_EVENT));
        recordingNotificationChannel.awaitQueuedNotifications();

        assertEquals(1, recordingNotificationChannel.countFor(CONTROL_EVENT.ticketId()));
        assertEquals(0, recordingNotificationChannel.countFor(TURN_NEAR_EVENT.ticketId()));
    }

    @Test
    void callNext_ticketBecomesNear_reachesChannelOnce() throws Exception {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        TicketTestHelper testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        ServiceType registration = testHelper.createActiveService("Registration", "R");
        Counter deskOne = testHelper.createCounter("Desk 1", registration);
        String staffToken = testHelper.loginAsNewStaff();
        User waitingStudent = testHelper.createUserInDatabase("Waiting Student", WAITING_STUDENT_EMAIL, Role.STUDENT);
        saveSubscriptionFor(transactionManager, pushSubscriptionRepository, waitingStudent.getId());
        for (int number = 1; number <= 3; number++) {
            testHelper.createWaitingTicketWithDistance(
                    WAITING_STUDENT_EMAIL, registration, number, TicketDistance.NEAR);
        }
        Ticket firstTicket = ticketWithNumber(1);
        Ticket thirdTicket = ticketWithNumber(3);

        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isOk());
        testHelper.markDone(staffToken, firstTicket.getId()).andExpect(status().isOk());
        recordedTurnBecameNearEvents.awaitQueuedDetections();
        recordingNotificationChannel.awaitQueuedNotifications();

        assertEquals(1, recordingNotificationChannel.countFor(thirdTicket.getId()));
    }

    private Ticket ticketWithNumber(int number) {
        return ticketRepository.findAll().stream()
                .filter(ticket -> ticket.getNumber() == number)
                .findFirst()
                .orElseThrow();
    }
}
