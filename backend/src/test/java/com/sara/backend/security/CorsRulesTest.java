package com.sara.backend.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("CORS rules")
class CorsRulesTest {

    private static final String UNKNOWN_ORIGIN = "http://unknown.example.com";
    private static final String WAITING_ROOM_URL = "/api/public/queue-status";
    private static final String ADMIN_SERVICES_URL = "/api/admin/services";

    @Autowired
    private MockMvc mockMvc;

    @Value("${dor.cors.allowed-origins:http://localhost:4200}")
    private List<String> allowedOrigins;

    @Test
    void getWaitingRoom_fromAllowedOrigin_returnsAllowOriginHeader() throws Exception {
        String allowedOrigin = allowedOrigins.getFirst();

        getWaitingRoomFrom(allowedOrigin)
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, allowedOrigin));
    }

    @Test
    void getWaitingRoom_fromUnknownOrigin_returnsForbiddenWithoutCorsHeaders() throws Exception {
        getWaitingRoomFrom(UNKNOWN_ORIGIN)
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void preflightAdminServices_fromAllowedOrigin_returnsCorsHeadersWithoutToken() throws Exception {
        String allowedOrigin = allowedOrigins.getFirst();

        preflightAdminServicesFrom(allowedOrigin)
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, allowedOrigin))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, containsString("GET")))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, containsString("Authorization")));
    }

    @Test
    void preflightAdminServices_fromUnknownOrigin_returnsForbiddenWithoutCorsHeaders() throws Exception {
        preflightAdminServicesFrom(UNKNOWN_ORIGIN)
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN))
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS))
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS));
    }

    private ResultActions getWaitingRoomFrom(String origin) throws Exception {
        return mockMvc.perform(get(WAITING_ROOM_URL).header(HttpHeaders.ORIGIN, origin));
    }

    private ResultActions preflightAdminServicesFrom(String origin) throws Exception {
        return mockMvc.perform(options(ADMIN_SERVICES_URL)
                .header(HttpHeaders.ORIGIN, origin)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization"));
    }
}
