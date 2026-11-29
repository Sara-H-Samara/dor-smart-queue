package com.sara.backend.controllers;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Admin daily statistics")
class DailyStatisticsControllerTest {

    private static final String URL = "/api/admin/statistics/daily";
    private static final String STUDENT_EMAIL = "student@example.com";
    private static final String INVALID_DATE_MESSAGE = "Date must be a real date in the form YYYY-MM-DD.";
    private static final String NULL_AVERAGE_WAIT_JSON = "\"averageWaitSeconds\":null";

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
    private JdbcTemplate jdbcTemplate;

    private TicketTestHelper testHelper;
    private String adminToken;
    private ServiceType registration;
    private ServiceType documents;
    private Counter registrationCounter;
    private Counter documentsCounter;
    private LocalDate today;
    private LocalDate yesterday;

    @BeforeEach
    void resetDatabaseWithTwoServicesAndOneStudent() throws Exception {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        adminToken = testHelper.loginAsAdmin();
        testHelper.createUserInDatabase("Student", STUDENT_EMAIL, Role.STUDENT);
        registration = testHelper.createActiveService("Registration", "R");
        documents = testHelper.createActiveService("Documents", "D");
        registrationCounter = testHelper.createCounter("Desk 1", registration);
        documentsCounter = testHelper.createCounter("Desk 2", documents);
        today = LocalDate.now();
        yesterday = today.minusDays(1);
    }

    @Test
    void getDailyStatistics_withoutToken_returnsUnauthorized() throws Exception {
        mockMvc.perform(get(URL)).andExpect(status().isUnauthorized());
    }

    @Test
    void getDailyStatistics_asStudent_returnsForbidden() throws Exception {
        String studentToken = testHelper.registerStudentAndLogin("other-student@example.com");

        mockMvc.perform(statisticsRequest(studentToken)).andExpect(status().isForbidden());
    }

    @Test
    void getDailyStatistics_asStaff_returnsForbidden() throws Exception {
        String staffToken = testHelper.loginAsNewStaff();

        mockMvc.perform(statisticsRequest(staffToken)).andExpect(status().isForbidden());
    }

    @Test
    void getDailyStatistics_withoutDate_returnsStatisticsOfToday() throws Exception {
        createTicketOnDate(registration, 1, today, TicketStatus.DONE);
        createTicketOnDate(registration, 2, today, TicketStatus.DONE);
        createTicketOnDate(registration, 3, today, TicketStatus.NO_SHOW);
        createTicketOnDate(registration, 4, today, TicketStatus.CANCELLED);
        createTicketOnDate(registration, 11, yesterday, TicketStatus.DONE);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.date").value(today.toString()))
                .andExpect(jsonPath("$.servedCount").value(2))
                .andExpect(jsonPath("$.noShowCount").value(1))
                .andExpect(jsonPath("$.cancelledCount").value(1));
    }

    @Test
    void getDailyStatistics_withDate_countsOnlyTicketsOfThatDate() throws Exception {
        LocalDate twoDaysAgo = today.minusDays(2);
        createTicketOnDate(registration, 1, today, TicketStatus.DONE);
        createTicketOnDate(registration, 11, yesterday, TicketStatus.DONE);
        createTicketOnDate(registration, 12, yesterday, TicketStatus.DONE);
        createTicketOnDate(registration, 13, yesterday, TicketStatus.NO_SHOW);
        createTicketOnDate(documents, 11, yesterday, TicketStatus.CANCELLED);
        createTicketOnDate(registration, 21, twoDaysAgo, TicketStatus.NO_SHOW);
        createTicketOnDate(registration, 22, twoDaysAgo, TicketStatus.CANCELLED);

        mockMvc.perform(statisticsRequest(adminToken).param("date", yesterday.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.date").value(yesterday.toString()))
                .andExpect(jsonPath("$.servedCount").value(2))
                .andExpect(jsonPath("$.noShowCount").value(1))
                .andExpect(jsonPath("$.cancelledCount").value(1));
    }

    @Test
    void getDailyStatistics_withTicketsInTwoServices_countsTicketsOfBothServices() throws Exception {
        createTicketOnDate(registration, 1, today, TicketStatus.DONE);
        createTicketOnDate(documents, 1, today, TicketStatus.DONE);
        createTicketOnDate(documents, 2, today, TicketStatus.DONE);
        createTicketOnDate(registration, 2, today, TicketStatus.NO_SHOW);
        createTicketOnDate(documents, 3, today, TicketStatus.NO_SHOW);
        createTicketOnDate(documents, 4, today, TicketStatus.CANCELLED);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.servedCount").value(3))
                .andExpect(jsonPath("$.noShowCount").value(2))
                .andExpect(jsonPath("$.cancelledCount").value(1));
    }

    @Test
    void getDailyStatistics_withInactiveService_stillCountsItsTickets() throws Exception {
        ServiceType closedService = testHelper.createInactiveService("Closed", "C");
        createTicketOnDate(closedService, 1, today, TicketStatus.DONE);
        createTicketOnDate(closedService, 2, today, TicketStatus.NO_SHOW);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.servedCount").value(1))
                .andExpect(jsonPath("$.noShowCount").value(1));
    }

    @Test
    void getDailyStatistics_withCancelledTicket_doesNotCountItAsNoShow() throws Exception {
        createTicketOnDate(registration, 1, today, TicketStatus.CANCELLED);
        createTicketOnDate(registration, 2, today, TicketStatus.CANCELLED);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.noShowCount").value(0))
                .andExpect(jsonPath("$.cancelledCount").value(2));
    }

    @Test
    void getDailyStatistics_withCalledTickets_returnsAverageWaitFromTakenToCalled() throws Exception {
        createCalledTicketWithWait(registration, registrationCounter, 1, today, TicketStatus.DONE, 60);
        createCalledTicketWithWait(documents, documentsCounter, 1, today, TicketStatus.CALLED, 180);
        createCalledTicketWithWait(registration, registrationCounter, 11, yesterday, TicketStatus.DONE, 3000);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageWaitSeconds").value(120));
    }

    @Test
    void getDailyStatistics_withNoShowTicket_includesItsWaitInAverageWait() throws Exception {
        createCalledTicketWithWait(registration, registrationCounter, 1, today, TicketStatus.DONE, 100);
        createCalledTicketWithWait(registration, registrationCounter, 2, today, TicketStatus.NO_SHOW, 300);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageWaitSeconds").value(200));
    }

    @Test
    void getDailyStatistics_withWaitingTicket_leavesItOutOfAverageWait() throws Exception {
        createCalledTicketWithWait(registration, registrationCounter, 1, today, TicketStatus.DONE, 120);
        Ticket waitingTicket = createTicketOnDate(registration, 2, today, TicketStatus.WAITING);
        updateCreatedAtInDatabase(waitingTicket, today.atStartOfDay());

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageWaitSeconds").value(120));
    }

    @Test
    void getDailyStatistics_withAverageBetweenSeconds_roundsToNearestSecond() throws Exception {
        createCalledTicketWithWait(registration, registrationCounter, 1, today, TicketStatus.DONE, 60);
        createCalledTicketWithWait(registration, registrationCounter, 2, today, TicketStatus.DONE, 61);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageWaitSeconds").value(61));
    }

    @Test
    void getDailyStatistics_withDayWithoutTickets_returnsZeroCountsAndNullAverageWait() throws Exception {
        createCalledTicketWithWait(registration, registrationCounter, 1, today, TicketStatus.DONE, 60);
        createTicketOnDate(registration, 2, today, TicketStatus.NO_SHOW);
        createTicketOnDate(registration, 3, today, TicketStatus.CANCELLED);

        mockMvc.perform(statisticsRequest(adminToken).param("date", yesterday.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.date").value(yesterday.toString()))
                .andExpect(jsonPath("$.servedCount").value(0))
                .andExpect(jsonPath("$.noShowCount").value(0))
                .andExpect(jsonPath("$.cancelledCount").value(0))
                .andExpect(content().string(containsString(NULL_AVERAGE_WAIT_JSON)));
    }

    @Test
    void getDailyStatistics_withoutCalledTickets_returnsNullAverageWait() throws Exception {
        createTicketOnDate(registration, 1, today, TicketStatus.WAITING);
        createTicketOnDate(registration, 2, today, TicketStatus.CANCELLED);

        mockMvc.perform(statisticsRequest(adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cancelledCount").value(1))
                .andExpect(content().string(containsString(NULL_AVERAGE_WAIT_JSON)));
    }

    @Test
    void getDailyStatistics_withTextDate_returnsBadRequest() throws Exception {
        mockMvc.perform(statisticsRequest(adminToken).param("date", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(INVALID_DATE_MESSAGE));
    }

    @Test
    void getDailyStatistics_withImpossibleDate_returnsBadRequest() throws Exception {
        mockMvc.perform(statisticsRequest(adminToken).param("date", "2026-02-30"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(INVALID_DATE_MESSAGE));
    }

    @Test
    void getDailyStatistics_withEmptyDate_returnsBadRequest() throws Exception {
        mockMvc.perform(statisticsRequest(adminToken).param("date", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(INVALID_DATE_MESSAGE));
    }

    @Test
    void getDailyStatistics_withFutureDate_returnsBadRequest() throws Exception {
        mockMvc.perform(statisticsRequest(adminToken).param("date", today.plusDays(1).toString()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The date cannot be in the future."));
    }

    private MockHttpServletRequestBuilder statisticsRequest(String token) {
        return get(URL).header("Authorization", "Bearer " + token);
    }

    private Ticket createTicketOnDate(ServiceType service, int number, LocalDate ticketDate, TicketStatus status) {
        return testHelper.createTicketOnDateForRegisteredStudent(STUDENT_EMAIL, service, number, ticketDate, status);
    }

    private void createCalledTicketWithWait(
            ServiceType service,
            Counter counter,
            int number,
            LocalDate ticketDate,
            TicketStatus status,
            long waitSeconds) {
        Ticket ticket = testHelper.createCalledTicketOnDateForRegisteredStudent(
                STUDENT_EMAIL, service, number, counter, ticketDate);
        LocalDateTime calledAt = ticketDate.atTime(10, 0);
        ticket.setCalledAt(calledAt);
        ticket.setStatus(status);
        ticketRepository.save(ticket);
        updateCreatedAtInDatabase(ticket, calledAt.minusSeconds(waitSeconds));
    }

    private void updateCreatedAtInDatabase(Ticket ticket, LocalDateTime createdAt) {
        jdbcTemplate.update("update tickets set created_at = ? where id = ?", createdAt, ticket.getId());
    }
}
