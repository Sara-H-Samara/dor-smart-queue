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
import org.mockito.AdditionalAnswers;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.AopTestUtils;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Automatic no-show")
class AutoNoShowServiceTest {

    private static final String FIRST_STUDENT_EMAIL = "a@example.com";
    private static final String SECOND_STUDENT_EMAIL = "b@example.com";
    private static final String STAFF_DESK_FIELD_OF_AUTO_NO_SHOW_SERVICE = "staffDeskService";
    private static final LocalDateTime CALLED_AT = LocalDateTime.of(2026, 11, 29, 9, 0);
    private static final int TIMEOUT_SECONDS = 120;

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
    private StaffDeskService staffDeskService;

    private TicketTestHelper testHelper;
    private ServiceType registration;
    private Counter deskOne;
    private Counter deskTwo;
    private String staffToken;
    private Object autoNoShowServiceTarget;

    @BeforeEach
    void resetDatabaseWithTwoStudentsAndTwoCounters() throws Exception {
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
        autoNoShowServiceTarget = AopTestUtils.getUltimateTargetObject(autoNoShowService);
    }

    @AfterEach
    void restoreStaffDeskServiceAndDeleteAllTickets() {
        ReflectionTestUtils.setField(
                autoNoShowServiceTarget, STAFF_DESK_FIELD_OF_AUTO_NO_SHOW_SERVICE, staffDeskService);
        ticketRepository.deleteAll();
    }

    @Test
    @DisplayName("A student called more than two minutes ago becomes a no-show")
    void markExpiredCalledTicketsNoShow_withTicketCalledMoreThanTimeoutAgo_marksNoShow() {
        Ticket called = createTicketCalledAt(FIRST_STUDENT_EMAIL, 1, deskOne, CALLED_AT);

        int markedTicketCount = autoNoShowService.markExpiredCalledTicketsNoShow(
                CALLED_AT.plusSeconds(TIMEOUT_SECONDS + 1));

        assertEquals(1, markedTicketCount);
        assertEquals(TicketStatus.NO_SHOW, statusOf(called));
    }

    @Test
    @DisplayName("A student called exactly two minutes ago is still called")
    void markExpiredCalledTicketsNoShow_withTicketCalledExactlyTimeoutAgo_keepsCalled() {
        Ticket called = createTicketCalledAt(FIRST_STUDENT_EMAIL, 1, deskOne, CALLED_AT);

        int markedTicketCount = autoNoShowService.markExpiredCalledTicketsNoShow(
                CALLED_AT.plusSeconds(TIMEOUT_SECONDS));

        assertEquals(0, markedTicketCount);
        assertEquals(TicketStatus.CALLED, statusOf(called));
    }

    @Test
    @DisplayName("A student called less than two minutes ago is still called")
    void markExpiredCalledTicketsNoShow_withTicketCalledLessThanTimeoutAgo_keepsCalled() {
        Ticket called = createTicketCalledAt(FIRST_STUDENT_EMAIL, 1, deskOne, CALLED_AT);

        int markedTicketCount = autoNoShowService.markExpiredCalledTicketsNoShow(
                CALLED_AT.plusSeconds(TIMEOUT_SECONDS - 1));

        assertEquals(0, markedTicketCount);
        assertEquals(TicketStatus.CALLED, statusOf(called));
    }

    @Test
    @DisplayName("An automatic no-show has no finish time, like a manual one")
    void markExpiredCalledTicketsNoShow_withExpiredTicket_keepsFinishedAtEmpty() {
        Ticket called = createTicketCalledAt(FIRST_STUDENT_EMAIL, 1, deskOne, CALLED_AT);

        autoNoShowService.markExpiredCalledTicketsNoShow(CALLED_AT.plusMinutes(3));

        assertNull(ticketRepository.findById(called.getId()).orElseThrow().getFinishedAt());
    }

    @Test
    @DisplayName("After an automatic no-show the counter can call the next student")
    void markExpiredCalledTicketsNoShow_withExpiredTicket_letsCounterCallNext() throws Exception {
        LocalDateTime calledThreeMinutesAgo = LocalDateTime.now().minusMinutes(3);
        createTicketCalledAt(FIRST_STUDENT_EMAIL, 1, deskOne, calledThreeMinutesAgo);
        testHelper.createTicketForRegisteredStudent(SECOND_STUDENT_EMAIL, registration, 2, TicketStatus.WAITING);
        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isConflict());

        autoNoShowService.markExpiredCalledTicketsNoShow(LocalDateTime.now());

        testHelper.callNext(staffToken, deskOne.getId()).andExpect(status().isOk());
    }

    @Test
    @DisplayName("A student called on an earlier day and never finished becomes a no-show")
    void markExpiredCalledTicketsNoShow_withCalledTicketFromEarlierDay_marksNoShow() {
        Ticket calledYesterday = testHelper.createCalledTicketOnDateForRegisteredStudent(
                FIRST_STUDENT_EMAIL, registration, 1, deskOne, LocalDate.now().minusDays(1));

        autoNoShowService.markExpiredCalledTicketsNoShow(LocalDateTime.now().plusMinutes(3));

        assertEquals(TicketStatus.NO_SHOW, statusOf(calledYesterday));
    }

    @Test
    @DisplayName("The job ignores done and waiting tickets")
    void markExpiredCalledTicketsNoShow_withDoneAndWaitingTickets_changesNothing() {
        Ticket done = testHelper.createFinishedTicketForRegisteredStudent(
                FIRST_STUDENT_EMAIL, registration, 1, deskOne, CALLED_AT, CALLED_AT.plusMinutes(1));
        Ticket waiting = testHelper.createTicketForRegisteredStudent(
                SECOND_STUDENT_EMAIL, registration, 2, TicketStatus.WAITING);

        int markedTicketCount = autoNoShowService.markExpiredCalledTicketsNoShow(CALLED_AT.plusMinutes(10));

        assertEquals(0, markedTicketCount);
        assertEquals(TicketStatus.DONE, statusOf(done));
        assertEquals(TicketStatus.WAITING, statusOf(waiting));
    }

    @Test
    @DisplayName("When one ticket fails, the other expired tickets still become no-shows")
    void markExpiredCalledTicketsNoShow_whenOneTicketFails_marksTheOtherTickets() {
        Ticket failing = createTicketCalledAt(FIRST_STUDENT_EMAIL, 1, deskOne, CALLED_AT);
        Ticket other = createTicketCalledAt(SECOND_STUDENT_EMAIL, 2, deskTwo, CALLED_AT.plusSeconds(1));
        StaffDeskService failingForOneTicket =
                Mockito.mock(StaffDeskService.class, AdditionalAnswers.delegatesTo(staffDeskService));
        Mockito.doThrow(new IllegalStateException("Simulated failure"))
                .when(failingForOneTicket).markTicketNoShowIfStillCalled(failing.getId());
        ReflectionTestUtils.setField(
                autoNoShowServiceTarget, STAFF_DESK_FIELD_OF_AUTO_NO_SHOW_SERVICE, failingForOneTicket);

        int markedTicketCount = autoNoShowService.markExpiredCalledTicketsNoShow(CALLED_AT.plusMinutes(3));

        assertEquals(1, markedTicketCount);
        assertEquals(TicketStatus.CALLED, statusOf(failing));
        assertEquals(TicketStatus.NO_SHOW, statusOf(other));
    }

    private Ticket createTicketCalledAt(String email, int number, Counter counter, LocalDateTime calledAt) {
        return testHelper.createCalledTicketCalledAtForRegisteredStudent(
                email, registration, number, counter, calledAt);
    }

    private TicketStatus statusOf(Ticket ticket) {
        return ticketRepository.findById(ticket.getId()).orElseThrow().getStatus();
    }
}
