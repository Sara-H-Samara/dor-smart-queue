package com.sara.backend.controllers;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Role;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.PushSubscriptionRepository;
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
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;

import static com.sara.backend.support.SimultaneousRequests.runAtTheSameTime;
import static com.sara.backend.support.SimultaneousRequests.statusesOf;
import static com.sara.backend.support.TicketTestHelper.fcmEndpoint;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Push subscriptions at the same time")
class PushSubscriptionConcurrencyTest {

    private static final int ROUNDS = 20;
    private static final int NO_CONTENT = 204;
    private static final int OK = 200;
    private static final int FORBIDDEN = 403;
    private static final int DEVICE_LIMIT = 5;
    private static final String STUDENT_EMAIL = "student@example.com";
    private static final String OTHER_STUDENT_EMAIL = "other@example.com";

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
    private PasswordEncoder passwordEncoder;

    @Autowired
    private DataSeeder dataSeeder;

    private TicketTestHelper testHelper;
    private String studentToken;

    @BeforeEach
    void resetDatabaseWithOneStudent() throws Exception {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
        studentToken = testHelper.registerStudentAndLogin(STUDENT_EMAIL);
    }

    @Test
    @DisplayName("Two new devices saved at once with five saved keep the limit of five")
    void subscribe_twoNewDevicesAtOnceWithFiveSaved_keepsFive() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            pushSubscriptionRepository.deleteAll();
            for (int deviceNumber = 1; deviceNumber <= DEVICE_LIMIT; deviceNumber++) {
                testHelper.subscribeToPush(studentToken, fcmEndpoint("device-" + deviceNumber));
            }

            List<MockHttpServletResponse> responses = runAtTheSameTime(List.of(
                    subscribeRequest(studentToken, "device-6"), subscribeRequest(studentToken, "device-7")));

            assertEquals(List.of(NO_CONTENT, NO_CONTENT), statusesOf(responses));
            assertEquals(DEVICE_LIMIT, pushSubscriptionRepository.countByUserId(userIdOf(STUDENT_EMAIL)));
        }
    }

    @Test
    @DisplayName("Two students who save the same endpoint at once leave one row")
    void subscribe_sameEndpointByTwoStudentsAtOnce_keepsOneRow() throws Exception {
        String otherStudentToken = testHelper.registerStudentAndLogin(OTHER_STUDENT_EMAIL);
        Set<Long> studentIds = Set.of(userIdOf(STUDENT_EMAIL), userIdOf(OTHER_STUDENT_EMAIL));
        for (int round = 0; round < ROUNDS; round++) {
            pushSubscriptionRepository.deleteAll();

            List<MockHttpServletResponse> responses = runAtTheSameTime(List.of(
                    subscribeRequest(studentToken, "shared-browser"),
                    subscribeRequest(otherStudentToken, "shared-browser")));

            assertEquals(List.of(NO_CONTENT, NO_CONTENT), statusesOf(responses));
            assertEquals(1, pushSubscriptionRepository.count());
            assertTrue(studentIds.contains(pushSubscriptionRepository.findAll().get(0).getUser().getId()));
        }
    }

    @Test
    @DisplayName("One student who saves the same endpoint twice at once leaves one row")
    void subscribe_sameEndpointTwiceAtOnceBySameStudent_keepsOneRow() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            pushSubscriptionRepository.deleteAll();

            List<MockHttpServletResponse> responses = runAtTheSameTime(List.of(
                    subscribeRequest(studentToken, "device-1"), subscribeRequest(studentToken, "device-1")));

            assertEquals(List.of(NO_CONTENT, NO_CONTENT), statusesOf(responses));
            assertEquals(1, pushSubscriptionRepository.count());
        }
    }

    @Test
    @DisplayName("A role change during a save never leaves a subscription of a staff member")
    void subscribeAndChangeRoleToStaff_atOnce_leaveNoSubscriptionOfStaff() throws Exception {
        String adminToken = testHelper.loginAsAdmin();
        Long studentId = userIdOf(STUDENT_EMAIL);
        for (int round = 0; round < ROUNDS; round++) {
            pushSubscriptionRepository.deleteAll();
            testHelper.updateRoleInDatabase(STUDENT_EMAIL, Role.STUDENT);
            Callable<MockHttpServletResponse> changeRoleRequest = () -> mockMvc.perform(
                            patch("/api/admin/users/{id}/role", studentId)
                                    .header("Authorization", "Bearer " + adminToken)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"role\":\"STAFF\"}"))
                    .andReturn().getResponse();

            List<MockHttpServletResponse> responses = runAtTheSameTime(List.of(
                    subscribeRequest(studentToken, "device-1"), changeRoleRequest));

            assertTrue(Set.of(NO_CONTENT, FORBIDDEN).contains(responses.get(0).getStatus()));
            assertEquals(OK, responses.get(1).getStatus());
            assertEquals(0, pushSubscriptionRepository.countByUserId(studentId));
        }
    }

    private Callable<MockHttpServletResponse> subscribeRequest(String token, String deviceToken) {
        return () -> testHelper.subscribeToPush(token, fcmEndpoint(deviceToken)).andReturn().getResponse();
    }

    private Long userIdOf(String email) {
        return userRepository.findByEmail(email).orElseThrow().getId();
    }
}
