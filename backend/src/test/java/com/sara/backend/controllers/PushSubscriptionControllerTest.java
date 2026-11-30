package com.sara.backend.controllers;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.dtos.requests.PushSubscriptionKeysRequest;
import com.sara.backend.dtos.requests.PushSubscriptionRemoveRequest;
import com.sara.backend.dtos.requests.PushSubscriptionRequest;
import com.sara.backend.entities.PushSubscription;
import com.sara.backend.entities.Role;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.services.PushSubscriptionService;
import com.sara.backend.support.TicketTestHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static com.sara.backend.support.TicketTestHelper.VALID_AUTH_SECRET;
import static com.sara.backend.support.TicketTestHelper.VALID_P256DH_KEY;
import static com.sara.backend.support.TicketTestHelper.encodeBase64Url;
import static com.sara.backend.support.TicketTestHelper.fcmEndpoint;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@ExtendWith(OutputCaptureExtension.class)
@DisplayName("Push subscriptions")
class PushSubscriptionControllerTest {

    private static final String STUDENT_EMAIL = "student@example.com";
    private static final String OTHER_STUDENT_EMAIL = "other@example.com";
    private static final String NOT_SUPPORTED_MESSAGE = "This push service is not supported.";
    private static final String OTHER_AUTH_SECRET = encodeBase64Url(filledBytes(16, (byte) 2));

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
    private PushSubscriptionService pushSubscriptionService;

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
    void subscribe_withValidSubscription_returnsNoContentAndStoresRow() throws Exception {
        testHelper.subscribeToPush(studentToken, fcmEndpoint("device-1"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        PushSubscription savedSubscription = onlySubscription();
        assertEquals(userIdOf(STUDENT_EMAIL), savedSubscription.getUser().getId());
        assertEquals(fcmEndpoint("device-1"), savedSubscription.getEndpoint());
        assertEquals(VALID_P256DH_KEY, savedSubscription.getP256dhKey());
        assertEquals(VALID_AUTH_SECRET, savedSubscription.getAuthKey());
        assertNotNull(savedSubscription.getRegisteredAt());
    }

    @Test
    void subscribe_withExtraExpirationTime_returnsNoContent() throws Exception {
        testHelper.sendPushSubscriptionBody(studentToken, """
                        {"endpoint":"%s","expirationTime":null,"keys":{"p256dh":"%s","auth":"%s"}}
                        """.formatted(fcmEndpoint("device-1"), VALID_P256DH_KEY, VALID_AUTH_SECRET))
                .andExpect(status().isNoContent());

        assertEquals(1, pushSubscriptionRepository.count());
    }

    @Test
    void subscribe_sameEndpointBySameStudent_updatesKeysWithoutNewRow() throws Exception {
        testHelper.subscribeToPush(studentToken, fcmEndpoint("device-1")).andExpect(status().isNoContent());

        testHelper.subscribeToPushWithKeys(studentToken, fcmEndpoint("device-1"), VALID_P256DH_KEY, OTHER_AUTH_SECRET)
                .andExpect(status().isNoContent());

        assertEquals(OTHER_AUTH_SECRET, onlySubscription().getAuthKey());
    }

    @Test
    void subscribe_sameEndpointByAnotherStudent_movesRowToThatStudent() throws Exception {
        testHelper.subscribeToPush(studentToken, fcmEndpoint("shared-browser")).andExpect(status().isNoContent());
        String otherStudentToken = testHelper.registerStudentAndLogin(OTHER_STUDENT_EMAIL);

        testHelper.subscribeToPush(otherStudentToken, fcmEndpoint("shared-browser"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        assertEquals(userIdOf(OTHER_STUDENT_EMAIL), onlySubscription().getUser().getId());
    }

    @Test
    void subscribe_sixthDevice_removesOldestAndKeepsFive() throws Exception {
        for (int deviceNumber = 1; deviceNumber <= 6; deviceNumber++) {
            testHelper.subscribeToPush(studentToken, fcmEndpoint("device-" + deviceNumber))
                    .andExpect(status().isNoContent());
        }

        assertEquals(devices(2, 3, 4, 5, 6), savedEndpoints());
    }

    @Test
    void subscribe_sixthDeviceAfterOldestSavedAgain_removesLeastRecentlySaved() throws Exception {
        for (int deviceNumber = 1; deviceNumber <= 5; deviceNumber++) {
            testHelper.subscribeToPush(studentToken, fcmEndpoint("device-" + deviceNumber))
                    .andExpect(status().isNoContent());
        }
        testHelper.subscribeToPush(studentToken, fcmEndpoint("device-1")).andExpect(status().isNoContent());

        testHelper.subscribeToPush(studentToken, fcmEndpoint("device-6")).andExpect(status().isNoContent());

        assertEquals(devices(1, 3, 4, 5, 6), savedEndpoints());
    }

    @Test
    void subscribe_deviceLimitOfOneStudent_doesNotRemoveDevicesOfAnotherStudent() throws Exception {
        String otherStudentToken = testHelper.registerStudentAndLogin(OTHER_STUDENT_EMAIL);
        testHelper.subscribeToPush(otherStudentToken, fcmEndpoint("other-device")).andExpect(status().isNoContent());

        for (int deviceNumber = 1; deviceNumber <= 6; deviceNumber++) {
            testHelper.subscribeToPush(studentToken, fcmEndpoint("device-" + deviceNumber))
                    .andExpect(status().isNoContent());
        }

        assertEquals(1, pushSubscriptionRepository.countByUserId(userIdOf(OTHER_STUDENT_EMAIL)));
        assertEquals(5, pushSubscriptionRepository.countByUserId(userIdOf(STUDENT_EMAIL)));
    }

    @Test
    void subscribe_withoutToken_returnsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/push/subscriptions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody(fcmEndpoint("device-1"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void subscribe_asStaff_returnsForbidden() throws Exception {
        String staffToken = testHelper.loginAsNewStaff();

        testHelper.subscribeToPush(staffToken, fcmEndpoint("device-1")).andExpect(status().isForbidden());

        assertEquals(0, pushSubscriptionRepository.count());
    }

    @Test
    void subscribe_asAdmin_returnsForbidden() throws Exception {
        String adminToken = testHelper.loginAsAdmin();

        testHelper.subscribeToPush(adminToken, fcmEndpoint("device-1")).andExpect(status().isForbidden());

        assertEquals(0, pushSubscriptionRepository.count());
    }

    @Test
    void subscribe_withBlankEndpoint_returnsBadRequest() throws Exception {
        testHelper.subscribeToPush(studentToken, " ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: endpoint."));
    }

    @Test
    void subscribe_withTooLongEndpoint_returnsBadRequest() throws Exception {
        String tooLongEndpoint = fcmEndpoint("a".repeat(1025 - fcmEndpoint("").length()));

        testHelper.subscribeToPush(studentToken, tooLongEndpoint)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: endpoint."));
    }

    @Test
    void subscribe_withMissingKeys_returnsBadRequest() throws Exception {
        testHelper.sendPushSubscriptionBody(studentToken, "{\"endpoint\":\"%s\"}".formatted(fcmEndpoint("device-1")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: keys."));
    }

    @Test
    void subscribe_withShortP256dh_returnsBadRequest() throws Exception {
        String shortKey = encodeBase64Url(filledBytes(64, (byte) 4));

        testHelper.subscribeToPushWithKeys(studentToken, fcmEndpoint("device-1"), shortKey, VALID_AUTH_SECRET)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: keys.p256dh."));
    }

    @Test
    void subscribe_withP256dhWithoutUncompressedPrefix_returnsBadRequest() throws Exception {
        String compressedLookingKey = encodeBase64Url(filledBytes(65, (byte) 2));

        testHelper.subscribeToPushWithKeys(
                        studentToken, fcmEndpoint("device-1"), compressedLookingKey, VALID_AUTH_SECRET)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: keys.p256dh."));
    }

    @Test
    void subscribe_withAuthNotBase64Url_returnsBadRequest() throws Exception {
        testHelper.subscribeToPushWithKeys(
                        studentToken, fcmEndpoint("device-1"), VALID_P256DH_KEY, "ab+/cdefghijklmnopqrst")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: keys.auth."));
    }

    @Test
    void subscribe_withBothKeysInvalid_namesBothFields() throws Exception {
        testHelper.subscribeToPushWithKeys(studentToken, fcmEndpoint("device-1"), "abc", "abc")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: keys.auth, keys.p256dh."));
    }

    @Test
    void subscribe_withMalformedJson_returnsBadRequest() throws Exception {
        testHelper.sendPushSubscriptionBody(studentToken, "{\"endpoint\":")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The request body is not valid JSON."));
    }

    @Test
    void subscribe_withEndpointNotAllowed_returnsBadRequestWithoutSaving() throws Exception {
        testHelper.subscribeToPush(studentToken, "https://fcm.googleapis.com.attacker.com/fcm/send/device-1")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(NOT_SUPPORTED_MESSAGE));

        assertEquals(0, pushSubscriptionRepository.count());
    }

    @Test
    void unsubscribe_ownEndpoint_deletesRow() throws Exception {
        testHelper.subscribeToPush(studentToken, fcmEndpoint("device-1")).andExpect(status().isNoContent());

        testHelper.unsubscribeFromPush(studentToken, fcmEndpoint("device-1"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        assertEquals(0, pushSubscriptionRepository.count());
    }

    @Test
    void unsubscribe_unknownEndpoint_returnsNoContent() throws Exception {
        testHelper.unsubscribeFromPush(studentToken, fcmEndpoint("never-saved")).andExpect(status().isNoContent());
    }

    @Test
    void unsubscribe_endpointOfAnotherStudent_keepsRowAndReturnsNoContent() throws Exception {
        String otherStudentToken = testHelper.registerStudentAndLogin(OTHER_STUDENT_EMAIL);
        testHelper.subscribeToPush(otherStudentToken, fcmEndpoint("other-device")).andExpect(status().isNoContent());

        testHelper.unsubscribeFromPush(studentToken, fcmEndpoint("other-device"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        assertEquals(userIdOf(OTHER_STUDENT_EMAIL), onlySubscription().getUser().getId());
    }

    @Test
    void unsubscribe_withBlankEndpoint_returnsBadRequest() throws Exception {
        testHelper.unsubscribeFromPush(studentToken, "")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid value for: endpoint."));
    }

    @Test
    void unsubscribe_withoutToken_returnsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/push/subscriptions/remove")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"endpoint\":\"%s\"}".formatted(fcmEndpoint("device-1"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unsubscribe_asStaff_returnsForbidden() throws Exception {
        String staffToken = testHelper.loginAsNewStaff();

        testHelper.unsubscribeFromPush(staffToken, fcmEndpoint("device-1")).andExpect(status().isForbidden());
    }

    @Test
    void saveSubscription_whenRoleChangedAfterTokenCheck_throwsAccessDeniedAndSavesNothing() {
        testHelper.updateRoleInDatabase(STUDENT_EMAIL, Role.STAFF);
        PushSubscriptionRequest request = new PushSubscriptionRequest(
                fcmEndpoint("device-1"), new PushSubscriptionKeysRequest(VALID_P256DH_KEY, VALID_AUTH_SECRET));

        assertThrows(AccessDeniedException.class,
                () -> pushSubscriptionService.saveSubscription(STUDENT_EMAIL, request));
        assertEquals(0, pushSubscriptionRepository.count());
    }

    @Test
    void deleteUser_withPushSubscriptions_deletesThemToo() throws Exception {
        testHelper.subscribeToPush(studentToken, fcmEndpoint("device-1")).andExpect(status().isNoContent());

        userRepository.deleteById(userIdOf(STUDENT_EMAIL));

        assertEquals(0, pushSubscriptionRepository.count());
    }

    @Test
    void subscribeAndUnsubscribe_withValidAndInvalidRequests_logNoEndpointOrKeys(CapturedOutput output)
            throws Exception {
        String secretDeviceToken = "secret-device-token-4f1c";
        int outputLengthBeforeRequests = output.getAll().length();
        testHelper.subscribeToPush(studentToken, fcmEndpoint(secretDeviceToken)).andExpect(status().isNoContent());
        testHelper.subscribeToPushWithKeys(studentToken, fcmEndpoint(secretDeviceToken), VALID_P256DH_KEY, "abc")
                .andExpect(status().isBadRequest());
        testHelper.subscribeToPush(studentToken, "https://attacker.com/" + secretDeviceToken)
                .andExpect(status().isBadRequest());
        testHelper.unsubscribeFromPush(studentToken, fcmEndpoint(secretDeviceToken))
                .andExpect(status().isNoContent());

        String outputOfRequests = output.getAll().substring(outputLengthBeforeRequests);
        assertFalse(outputOfRequests.contains(secretDeviceToken));
        assertFalse(outputOfRequests.contains(VALID_P256DH_KEY));
        assertFalse(outputOfRequests.contains(VALID_AUTH_SECRET));
    }

    @Test
    void pushRequests_toString_hideEndpointAndKeys() {
        PushSubscriptionKeysRequest keys = new PushSubscriptionKeysRequest(VALID_P256DH_KEY, VALID_AUTH_SECRET);
        List<String> printedRequests = List.of(
                new PushSubscriptionRequest(fcmEndpoint("device-1"), keys).toString(),
                keys.toString(),
                new PushSubscriptionRemoveRequest(fcmEndpoint("device-1")).toString());

        for (String printedRequest : printedRequests) {
            assertFalse(printedRequest.contains("device-1"), printedRequest);
            assertFalse(printedRequest.contains(VALID_P256DH_KEY), printedRequest);
            assertFalse(printedRequest.contains(VALID_AUTH_SECRET), printedRequest);
            assertTrue(printedRequest.endsWith("[hidden]"), printedRequest);
        }
    }

    private static byte[] filledBytes(int length, byte value) {
        byte[] bytes = new byte[length];
        Arrays.fill(bytes, value);
        return bytes;
    }

    private String validBody(String endpoint) {
        return """
                {"endpoint":"%s","keys":{"p256dh":"%s","auth":"%s"}}
                """.formatted(endpoint, VALID_P256DH_KEY, VALID_AUTH_SECRET);
    }

    private PushSubscription onlySubscription() {
        List<PushSubscription> subscriptions = pushSubscriptionRepository.findAll();
        assertEquals(1, subscriptions.size());
        return subscriptions.get(0);
    }

    private Set<String> savedEndpoints() {
        return pushSubscriptionRepository.findAll().stream()
                .map(PushSubscription::getEndpoint)
                .collect(Collectors.toSet());
    }

    private Set<String> devices(int... deviceNumbers) {
        return Arrays.stream(deviceNumbers)
                .mapToObj(deviceNumber -> fcmEndpoint("device-" + deviceNumber))
                .collect(Collectors.toSet());
    }

    private Long userIdOf(String email) {
        return userRepository.findByEmail(email).orElseThrow().getId();
    }
}
