package com.sara.backend.notifications.push;

import com.sara.backend.support.VapidTestKeys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.util.List;
import java.util.regex.Pattern;

import static com.sara.backend.support.VapidTestKeys.TEST_SUBJECT;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ExtendWith(OutputCaptureExtension.class)
@DisplayName("VAPID key loading")
class VapidKeyLoaderTest {

    private VapidTestKeys vapidTestKeys;

    @BeforeEach
    void generateTestKeys() throws Exception {
        vapidTestKeys = VapidTestKeys.generate();
    }

    @Test
    void load_withAllMissing_disablesPushAndLogsOnce(CapturedOutput output) {
        int outputLengthBefore = output.getAll().length();

        VapidKeyLoader vapidKeyLoader = new VapidKeyLoader(new VapidSettings(null, null, null));

        assertTrue(vapidKeyLoader.credentials().isEmpty());
        String newOutput = output.getAll().substring(outputLengthBefore);
        assertEquals(1, newOutput.split(Pattern.quote(VapidKeyLoader.PUSH_OFF_MESSAGE), -1).length - 1);
    }

    @Test
    void load_withAllBlank_disablesPush() {
        assertTrue(new VapidKeyLoader(new VapidSettings("", " ", "")).credentials().isEmpty());
    }

    @Test
    void load_withOneMissing_throwsNamingVariable() {
        IllegalStateException failure = assertThrows(IllegalStateException.class, () -> new VapidKeyLoader(
                new VapidSettings(vapidTestKeys.publicKey(), vapidTestKeys.privateKey(), null)));

        assertTrue(failure.getMessage().contains(VapidKeyLoader.SUBJECT_VARIABLE), failure.getMessage());
    }

    @Test
    void load_withBadSubject_throws() {
        IllegalStateException failure = assertThrows(IllegalStateException.class, () -> new VapidKeyLoader(
                new VapidSettings(vapidTestKeys.publicKey(), vapidTestKeys.privateKey(), "test@example.com")));

        assertTrue(failure.getMessage().contains(VapidKeyLoader.SUBJECT_VARIABLE), failure.getMessage());
    }

    @Test
    void load_withInvalidPublicKey_throws() {
        IllegalStateException failure = assertThrows(IllegalStateException.class, () -> new VapidKeyLoader(
                new VapidSettings("not-a-key", vapidTestKeys.privateKey(), TEST_SUBJECT)));

        assertTrue(failure.getMessage().contains(VapidKeyLoader.PUBLIC_KEY_VARIABLE), failure.getMessage());
    }

    @Test
    void load_withInvalidPrivateKey_throws() {
        IllegalStateException failure = assertThrows(IllegalStateException.class, () -> new VapidKeyLoader(
                new VapidSettings(vapidTestKeys.publicKey(), "bm90LWEta2V5", TEST_SUBJECT)));

        assertTrue(failure.getMessage().contains(VapidKeyLoader.PRIVATE_KEY_VARIABLE), failure.getMessage());
    }

    @Test
    void load_withMismatchedPair_throws() throws Exception {
        VapidTestKeys otherKeys = VapidTestKeys.generate();

        IllegalStateException failure = assertThrows(IllegalStateException.class, () -> new VapidKeyLoader(
                new VapidSettings(otherKeys.publicKey(), vapidTestKeys.privateKey(), TEST_SUBJECT)));

        assertTrue(failure.getMessage().contains("does not belong to"), failure.getMessage());
    }

    @Test
    void load_withValidKeys_enablesPushWithSamePublicKey() {
        VapidCredentials vapidCredentials = new VapidKeyLoader(vapidTestKeys.settings()).credentials().orElseThrow();

        assertEquals(vapidTestKeys.publicKey(), vapidCredentials.publicKey());
        assertEquals(vapidTestKeys.publicKey(),
                vapidCredentials.keyPair().extractPublicKeyInUncompressedFormAsString());
        assertEquals(TEST_SUBJECT, vapidCredentials.subject());
    }

    @Test
    void load_failures_neverPrintKeyValues(CapturedOutput output) throws Exception {
        int outputLengthBefore = output.getAll().length();
        VapidTestKeys otherKeys = VapidTestKeys.generate();
        List<VapidSettings> brokenSettings = List.of(
                new VapidSettings(vapidTestKeys.publicKey(), vapidTestKeys.privateKey(), null),
                new VapidSettings(vapidTestKeys.publicKey(), vapidTestKeys.privateKey(), "bad-subject"),
                new VapidSettings(otherKeys.publicKey(), vapidTestKeys.privateKey(), TEST_SUBJECT),
                new VapidSettings(vapidTestKeys.privateKey(), vapidTestKeys.publicKey(), TEST_SUBJECT));

        for (VapidSettings settings : brokenSettings) {
            IllegalStateException failure =
                    assertThrows(IllegalStateException.class, () -> new VapidKeyLoader(settings));
            assertFalse(failure.getMessage().contains(vapidTestKeys.privateKey()));
            assertFalse(failure.getMessage().contains(vapidTestKeys.publicKey()));
        }
        assertFalse(output.getAll().substring(outputLengthBefore).contains(vapidTestKeys.privateKey()));
        assertEquals("VapidSettings[hidden]", vapidTestKeys.settings().toString());
    }
}
