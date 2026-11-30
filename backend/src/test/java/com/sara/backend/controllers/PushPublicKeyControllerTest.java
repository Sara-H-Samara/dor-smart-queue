package com.sara.backend.controllers;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.notifications.push.VapidKeyLoader;
import com.sara.backend.notifications.push.VapidSettings;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.support.TicketTestHelper;
import com.sara.backend.support.VapidTestKeys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Push public key")
class PushPublicKeyControllerTest {

    private static final String PUBLIC_KEY_URL = "/api/push/public-key";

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

    @BeforeEach
    void resetDatabaseWithSeededUsers() {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
        testHelper = new TicketTestHelper(
                mockMvc, userRepository, serviceTypeRepository, ticketRepository, counterRepository, passwordEncoder);
    }

    @Test
    void getPublicKey_withoutToken_returnsUnauthorized() throws Exception {
        mockMvc.perform(get(PUBLIC_KEY_URL)).andExpect(status().isUnauthorized());
    }

    @Test
    void getPublicKey_asStaff_returnsForbidden() throws Exception {
        String staffToken = testHelper.loginAsNewStaff();

        mockMvc.perform(get(PUBLIC_KEY_URL).header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void getPublicKey_whenPushOff_returnsNotFound() {
        PushPublicKeyController controller =
                new PushPublicKeyController(new VapidKeyLoader(new VapidSettings(null, null, null)));

        ResponseStatusException failure = assertThrows(ResponseStatusException.class, controller::getPublicKey);

        assertEquals(HttpStatus.NOT_FOUND, failure.getStatusCode());
        assertEquals(PushPublicKeyController.PUSH_NOT_AVAILABLE_MESSAGE, failure.getReason());
    }

    @Test
    void getPublicKey_whenPushOn_returnsKey() throws Exception {
        VapidTestKeys vapidTestKeys = VapidTestKeys.generate();
        PushPublicKeyController controller =
                new PushPublicKeyController(new VapidKeyLoader(vapidTestKeys.settings()));

        assertEquals(vapidTestKeys.publicKey(), controller.getPublicKey().publicKey());
    }
}
