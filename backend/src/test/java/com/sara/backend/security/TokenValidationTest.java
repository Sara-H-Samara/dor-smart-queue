package com.sara.backend.security;

import com.sara.backend.configurations.DataSeeder;
import com.sara.backend.entities.Role;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Token validation")
class TokenValidationTest {

    private static final String ADMIN_EMAIL = "admin@dor.com";
    private static final String ADMIN_SERVICES_URL = "/api/admin/services";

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
    private DataSeeder dataSeeder;

    @Value("${jwt.secret}")
    private String base64Secret;

    @BeforeEach
    void resetDatabaseWithSeededAdmin() {
        ticketRepository.deleteAll();
        counterRepository.deleteAll();
        serviceTypeRepository.deleteAll();
        userRepository.deleteAll();
        dataSeeder.run();
    }

    @Test
    void listAdminServices_withValidToken_returnsOk() throws Exception {
        String validToken = buildAdminToken(configuredSigningKey(), Instant.now().plus(1, ChronoUnit.HOURS));

        listAdminServices(validToken).andExpect(status().isOk());
    }

    @Test
    void listAdminServices_withExpiredToken_returnsUnauthorized() throws Exception {
        String expiredToken = buildAdminToken(configuredSigningKey(), Instant.now().minus(1, ChronoUnit.HOURS));

        listAdminServices(expiredToken).andExpect(status().isUnauthorized());
    }

    @Test
    void listAdminServices_withTokenSignedByWrongKey_returnsUnauthorized() throws Exception {
        String wrongKeyToken = buildAdminToken(differentSigningKey(), Instant.now().plus(1, ChronoUnit.HOURS));

        listAdminServices(wrongKeyToken).andExpect(status().isUnauthorized());
    }

    @Test
    void listAdminServices_withMalformedToken_returnsUnauthorized() throws Exception {
        listAdminServices("not-a-token").andExpect(status().isUnauthorized());
    }

    private ResultActions listAdminServices(String token) throws Exception {
        return mockMvc.perform(get(ADMIN_SERVICES_URL).header("Authorization", "Bearer " + token));
    }

    private String buildAdminToken(SecretKey signingKey, Instant expiresAt) {
        return Jwts.builder()
                .subject(ADMIN_EMAIL)
                .claim(JwtService.ROLE_CLAIM, Role.ADMIN.name())
                .expiration(Date.from(expiresAt))
                .signWith(signingKey)
                .compact();
    }

    private SecretKey configuredSigningKey() {
        return Keys.hmacShaKeyFor(Decoders.BASE64.decode(base64Secret));
    }

    private SecretKey differentSigningKey() {
        byte[] keyBytes = Decoders.BASE64.decode(base64Secret);
        keyBytes[0] ^= 1;
        return Keys.hmacShaKeyFor(keyBytes);
    }
}
