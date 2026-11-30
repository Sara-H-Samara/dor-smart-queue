package com.sara.backend.services;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@DisplayName("Push endpoint policy")
class PushEndpointPolicyTest {

    private static final int LONGEST_ENDPOINT = 1024;

    private final PushEndpointPolicy pushEndpointPolicy = new PushEndpointPolicy();

    @ParameterizedTest
    @ValueSource(strings = {
            "https://fcm.googleapis.com/fcm/send/abc123",
            "https://updates.push.services.mozilla.com/wpush/v2/abc123",
            "https://web.push.apple.com/QGuQyavXutnMH7AUsgbBMAKsrQZsn7rTjFAaxPxNOaHOm",
            "https://wns2-par02p.notify.windows.com/w/?token=abc123",
            "HTTPS://FCM.GOOGLEAPIS.COM/fcm/send/abc123",
            "https://fcm.googleapis.com:443/fcm/send/abc123"
    })
    void rejectUnlessAllowed_withAllowedPushService_doesNotThrow(String endpoint) {
        assertDoesNotThrow(() -> pushEndpointPolicy.rejectUnlessAllowed(endpoint));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "http://fcm.googleapis.com/fcm/send/abc123",
            "ftp://fcm.googleapis.com/fcm/send/abc123",
            "javascript:alert(1)",
            "/fcm/send/abc123",
            "https:///fcm/send/abc123",
            "https://fcm.googleapis.com@attacker.com/fcm/send/abc123",
            "https://user:secret@fcm.googleapis.com/fcm/send/abc123",
            "https://attacker.com#@fcm.googleapis.com",
            "https://attacker.com/fcm.googleapis.com",
            "https://fcm.googleapis.com.attacker.com/fcm/send/abc123",
            "https://evil-fcm.googleapis.com.attacker.com/fcm/send/abc123",
            "https://evilfcm.googleapis.com/fcm/send/abc123",
            "https://evil.fcm.googleapis.com/fcm/send/abc123",
            "https://fcm.googleapis.com./fcm/send/abc123",
            "https://fcm.googleapis.com:8443/fcm/send/abc123",
            "https://fcm%2Egoogleapis.com/fcm/send/abc123",
            "https://fcm.googleapis.cοm/fcm/send/abc123",
            "https://fcm.googleapis.com\\@attacker.com/fcm/send/abc123",
            " https://fcm.googleapis.com/fcm/send/abc123",
            "https://127.0.0.1/fcm/send/abc123",
            "https://[::1]/fcm/send/abc123",
            "https://localhost/fcm/send/abc123",
            "https://android.googleapis.com/gcm/send/abc123",
            "https://notify.windows.com/w/?token=abc123",
            "https://a.b.notify.windows.com/w/?token=abc123",
            "https://xnotify.windows.com/w/?token=abc123",
            "https://wns2-par02p.notify.windows.com.attacker.com/w/?token=abc123",
            "https://wns2_par02p.notify.windows.com/w/?token=abc123"
    })
    void rejectUnlessAllowed_withEndpointOutsideAllowlist_throwsBadRequest(String endpoint) {
        ResponseStatusException rejection = assertThrows(
                ResponseStatusException.class, () -> pushEndpointPolicy.rejectUnlessAllowed(endpoint));

        assertEquals(HttpStatus.BAD_REQUEST, rejection.getStatusCode());
        assertEquals(PushEndpointPolicy.NOT_SUPPORTED_MESSAGE, rejection.getReason());
    }

    @Test
    void rejectUnlessAllowed_withLongestAllowedLength_doesNotThrow() {
        String endpoint = endpointOfLength(LONGEST_ENDPOINT);

        assertDoesNotThrow(() -> pushEndpointPolicy.rejectUnlessAllowed(endpoint));
    }

    @Test
    void rejectUnlessAllowed_withOneCharacterTooLong_throwsBadRequest() {
        String endpoint = endpointOfLength(LONGEST_ENDPOINT + 1);

        assertThrows(ResponseStatusException.class, () -> pushEndpointPolicy.rejectUnlessAllowed(endpoint));
    }

    @Test
    void rejectUnlessAllowed_withNullEndpoint_throwsBadRequest() {
        assertThrows(ResponseStatusException.class, () -> pushEndpointPolicy.rejectUnlessAllowed(null));
    }

    private String endpointOfLength(int length) {
        String prefix = "https://fcm.googleapis.com/fcm/send/";
        return prefix + "a".repeat(length - prefix.length());
    }
}
