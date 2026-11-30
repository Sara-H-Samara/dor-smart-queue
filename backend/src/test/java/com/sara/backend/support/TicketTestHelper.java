package com.sara.backend.support;

import com.jayway.jsonpath.JsonPath;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketDistance;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.entities.User;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import org.hamcrest.Matcher;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Base64;

import static org.hamcrest.Matchers.both;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

public class TicketTestHelper {

    public static final int DEFAULT_NO_SHOW_TIMEOUT_SECONDS = 120;
    public static final String VALID_P256DH_KEY = encodeBase64Url(uncompressedP256PointBytes());
    public static final String VALID_AUTH_SECRET = encodeBase64Url(new byte[16]);

    private static final String STUDENT_PASSWORD = "secret123";
    private static final int REQUEST_TIME_ALLOWANCE_MILLISECONDS = 5_000;

    public static String fcmEndpoint(String deviceToken) {
        return "https://fcm.googleapis.com/fcm/send/" + deviceToken;
    }

    public static String encodeBase64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static byte[] uncompressedP256PointBytes() {
        byte[] pointBytes = new byte[65];
        Arrays.fill(pointBytes, (byte) 1);
        pointBytes[0] = 0x04;
        return pointBytes;
    }

    public static Matcher<Integer> millisecondsUntilNoShowWhenCalledSecondsAgo(int secondsSinceCall) {
        int millisecondsLeftWithoutRequestTime = (DEFAULT_NO_SHOW_TIMEOUT_SECONDS - secondsSinceCall) * 1_000;
        return both(greaterThan(millisecondsLeftWithoutRequestTime - REQUEST_TIME_ALLOWANCE_MILLISECONDS))
                .and(lessThanOrEqualTo(millisecondsLeftWithoutRequestTime));
    }

    private final MockMvc mockMvc;
    private final UserRepository userRepository;
    private final ServiceTypeRepository serviceTypeRepository;
    private final TicketRepository ticketRepository;
    private final CounterRepository counterRepository;
    private final PasswordEncoder passwordEncoder;

    public TicketTestHelper(
            MockMvc mockMvc,
            UserRepository userRepository,
            ServiceTypeRepository serviceTypeRepository,
            TicketRepository ticketRepository,
            CounterRepository counterRepository,
            PasswordEncoder passwordEncoder) {
        this.mockMvc = mockMvc;
        this.userRepository = userRepository;
        this.serviceTypeRepository = serviceTypeRepository;
        this.ticketRepository = ticketRepository;
        this.counterRepository = counterRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public String loginAndGetToken(String email, String password) throws Exception {
        String responseBody = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(responseBody, "$.token");
    }

    public String registerStudentAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Student","email":"%s","password":"%s"}
                                """.formatted(email, STUDENT_PASSWORD)))
                .andExpect(status().isCreated());
        return loginAndGetToken(email, STUDENT_PASSWORD);
    }

    public String loginAsAdmin() throws Exception {
        return loginAndGetToken("admin@dor.com", "admin12345");
    }

    public String loginAsNewStaff() throws Exception {
        User staff = new User();
        staff.setFullName("Test Staff");
        staff.setEmail("test-staff@example.com");
        staff.setPasswordHash(passwordEncoder.encode("staff12345"));
        staff.setRole(Role.STAFF);
        userRepository.save(staff);
        return loginAndGetToken("test-staff@example.com", "staff12345");
    }

    public User createUserInDatabase(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(STUDENT_PASSWORD));
        user.setRole(role);
        return userRepository.save(user);
    }

    public void updateRoleInDatabase(String email, Role role) {
        User user = userRepository.findByEmail(email).orElseThrow();
        user.setRole(role);
        userRepository.save(user);
    }

    public ServiceType createActiveService(String name, String code) {
        ServiceType service = new ServiceType();
        service.setName(name);
        service.setCode(code);
        service.setActive(true);
        return serviceTypeRepository.save(service);
    }

    public ServiceType createInactiveService(String name, String code) {
        ServiceType service = new ServiceType();
        service.setName(name);
        service.setCode(code);
        service.setActive(false);
        return serviceTypeRepository.save(service);
    }

    public Counter createCounter(String name, ServiceType service) {
        Counter counter = new Counter();
        counter.setName(name);
        counter.setServiceType(service);
        return counterRepository.save(counter);
    }

    public Counter createInactiveCounter(String name, ServiceType service) {
        Counter counter = new Counter();
        counter.setName(name);
        counter.setServiceType(service);
        counter.setActive(false);
        return counterRepository.save(counter);
    }

    public Ticket createTicketForRegisteredStudent(
            String email, ServiceType service, int number, TicketStatus status) {
        Ticket ticket = new Ticket();
        ticket.setStudent(userRepository.findByEmail(email).orElseThrow());
        ticket.setServiceType(service);
        ticket.setNumber(number);
        ticket.setTicketDate(LocalDate.now());
        ticket.setStatus(status);
        return ticketRepository.save(ticket);
    }

    public Ticket createWaitingTicketWithDistance(
            String email, ServiceType service, int number, TicketDistance distance) {
        Ticket ticket = createTicketForRegisteredStudent(email, service, number, TicketStatus.WAITING);
        ticket.setDistance(distance);
        return ticketRepository.save(ticket);
    }

    public Ticket createCalledTicketForRegisteredStudent(
            String email, ServiceType service, int number, Counter counter) {
        Ticket ticket = new Ticket();
        ticket.setStudent(userRepository.findByEmail(email).orElseThrow());
        ticket.setServiceType(service);
        ticket.setNumber(number);
        ticket.setTicketDate(LocalDate.now());
        ticket.setStatus(TicketStatus.CALLED);
        ticket.setCounter(counter);
        ticket.setCalledAt(LocalDateTime.now());
        return ticketRepository.save(ticket);
    }

    public Ticket createCalledTicketCalledAtForRegisteredStudent(
            String email, ServiceType service, int number, Counter counter, LocalDateTime calledAt) {
        Ticket ticket = createCalledTicketForRegisteredStudent(email, service, number, counter);
        ticket.setCalledAt(calledAt);
        return ticketRepository.save(ticket);
    }

    public Ticket createNoShowTicketCalledAtForRegisteredStudent(
            String email, ServiceType service, int number, Counter counter, LocalDateTime calledAt) {
        Ticket ticket = createCalledTicketCalledAtForRegisteredStudent(email, service, number, counter, calledAt);
        ticket.setStatus(TicketStatus.NO_SHOW);
        return ticketRepository.save(ticket);
    }

    public Ticket createFinishedTicketForRegisteredStudent(
            String email, ServiceType service, int number, Counter counter, Duration serviceDuration) {
        LocalDateTime finishedAt = LocalDateTime.now();
        return createFinishedTicketForRegisteredStudent(
                email, service, number, counter, finishedAt.minus(serviceDuration), finishedAt);
    }

    public Ticket createFinishedTicketForRegisteredStudent(
            String email,
            ServiceType service,
            int number,
            Counter counter,
            LocalDateTime calledAt,
            LocalDateTime finishedAt) {
        Ticket ticket = createCalledTicketCalledAtForRegisteredStudent(email, service, number, counter, calledAt);
        ticket.setStatus(TicketStatus.DONE);
        ticket.setFinishedAt(finishedAt);
        return ticketRepository.save(ticket);
    }

    public void createFinishedTicketDaysAgoForRegisteredStudent(
            String email, ServiceType service, int number, Counter counter, int daysAgo, Duration serviceDuration) {
        LocalDateTime finishedAt = LocalDateTime.now().minusDays(daysAgo);
        Ticket ticket = createFinishedTicketForRegisteredStudent(
                email, service, number, counter, finishedAt.minus(serviceDuration), finishedAt);
        ticket.setTicketDate(finishedAt.toLocalDate());
        ticketRepository.save(ticket);
    }

    public Ticket createCalledTicketOnDateForRegisteredStudent(
            String email, ServiceType service, int number, Counter counter, LocalDate ticketDate) {
        Ticket ticket = createCalledTicketForRegisteredStudent(email, service, number, counter);
        ticket.setTicketDate(ticketDate);
        return ticketRepository.save(ticket);
    }

    public Ticket createTicketOnDateForRegisteredStudent(
            String email, ServiceType service, int number, LocalDate ticketDate, TicketStatus status) {
        Ticket ticket = createTicketForRegisteredStudent(email, service, number, status);
        ticket.setTicketDate(ticketDate);
        return ticketRepository.save(ticket);
    }

    public ResultActions getMyActiveTicket(String token) throws Exception {
        return mockMvc.perform(get("/api/tickets/me").header("Authorization", "Bearer " + token));
    }

    public ResultActions takeTicket(String token, Long serviceId) throws Exception {
        return mockMvc.perform(post("/api/tickets")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"serviceId\":%d}".formatted(serviceId)));
    }

    public ResultActions cancelMyTicket(String token) throws Exception {
        return mockMvc.perform(post("/api/tickets/me/cancel")
                .header("Authorization", "Bearer " + token));
    }

    public ResultActions callNext(String token, Long counterId) throws Exception {
        return mockMvc.perform(post("/api/counters/{counterId}/call-next", counterId)
                .header("Authorization", "Bearer " + token));
    }

    public ResultActions listCounters(String token) throws Exception {
        return mockMvc.perform(get("/api/counters").header("Authorization", "Bearer " + token));
    }

    public ResultActions getCurrentStudent(String token, Long counterId) throws Exception {
        return mockMvc.perform(get("/api/counters/{counterId}/current", counterId)
                .header("Authorization", "Bearer " + token));
    }

    public ResultActions getWaitingList(String token, Long counterId) throws Exception {
        return mockMvc.perform(get("/api/counters/{counterId}/waiting", counterId)
                .header("Authorization", "Bearer " + token));
    }

    public ResultActions markDone(String token, Long ticketId) throws Exception {
        return mockMvc.perform(post("/api/tickets/{ticketId}/done", ticketId)
                .header("Authorization", "Bearer " + token));
    }

    public ResultActions markNoShow(String token, Long ticketId) throws Exception {
        return mockMvc.perform(post("/api/tickets/{ticketId}/no-show", ticketId)
                .header("Authorization", "Bearer " + token));
    }

    public ResultActions takeTicketWithDistance(String token, Long serviceId, TicketDistance distance)
            throws Exception {
        return mockMvc.perform(post("/api/tickets")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"serviceId\":%d,\"distance\":\"%s\"}".formatted(serviceId, distance)));
    }

    public ResultActions updateCounterActive(String adminToken, Long counterId, boolean active) throws Exception {
        return mockMvc.perform(patch("/api/admin/counters/{id}/active", counterId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":%s}".formatted(active)));
    }

    public ResultActions updateCounter(String adminToken, Long counterId, String name, Long serviceId)
            throws Exception {
        return mockMvc.perform(put("/api/admin/counters/{id}", counterId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"%s\",\"serviceId\":%d}".formatted(name, serviceId)));
    }

    public ResultActions updateServiceActive(String adminToken, Long serviceId, boolean active) throws Exception {
        return mockMvc.perform(patch("/api/admin/services/{id}/active", serviceId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":%s}".formatted(active)));
    }

    public ResultActions subscribeToPush(String token, String endpoint) throws Exception {
        return subscribeToPushWithKeys(token, endpoint, VALID_P256DH_KEY, VALID_AUTH_SECRET);
    }

    public ResultActions subscribeToPushWithKeys(String token, String endpoint, String p256dhKey, String authSecret)
            throws Exception {
        return sendPushRequest(token, "/api/push/subscriptions", """
                {"endpoint":"%s","keys":{"p256dh":"%s","auth":"%s"}}
                """.formatted(endpoint, p256dhKey, authSecret));
    }

    public ResultActions sendPushSubscriptionBody(String token, String body) throws Exception {
        return sendPushRequest(token, "/api/push/subscriptions", body);
    }

    public ResultActions unsubscribeFromPush(String token, String endpoint) throws Exception {
        return sendPushRequest(token, "/api/push/subscriptions/remove", "{\"endpoint\":\"%s\"}".formatted(endpoint));
    }

    private ResultActions sendPushRequest(String token, String path, String body) throws Exception {
        return mockMvc.perform(post(path)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
