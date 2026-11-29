package com.sara.backend.repositories;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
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

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Expired called tickets query")
class CalledTicketQueryTest {

    private static final String STUDENT_EMAIL = "a@example.com";
    private static final LocalDateTime CALLED_AT = LocalDateTime.of(2026, 11, 29, 9, 0);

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
    @DisplayName("A called ticket from before the cutoff is found")
    void findIdsOfCalledTicketsCalledBefore_withOldCalledTicket_returnsIt() {
        Ticket called = testHelper.createCalledTicketCalledAtForRegisteredStudent(
                STUDENT_EMAIL, registration, 1, deskOne, CALLED_AT);

        List<Long> ticketIds = ticketRepository.findIdsOfCalledTicketsCalledBefore(CALLED_AT.plusMinutes(1));

        assertEquals(List.of(called.getId()), ticketIds);
    }

    @Test
    @DisplayName("An old done ticket is not found")
    void findIdsOfCalledTicketsCalledBefore_withOldDoneTicket_ignoresIt() {
        testHelper.createFinishedTicketForRegisteredStudent(
                STUDENT_EMAIL, registration, 1, deskOne, CALLED_AT, CALLED_AT.plusSeconds(30));

        assertTrue(ticketRepository.findIdsOfCalledTicketsCalledBefore(CALLED_AT.plusMinutes(1)).isEmpty());
    }
}
