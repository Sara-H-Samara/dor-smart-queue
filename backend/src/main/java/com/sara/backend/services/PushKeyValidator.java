package com.sara.backend.services;

import com.sara.backend.dtos.requests.PushSubscriptionKeysRequest;
import com.sara.backend.exceptions.ValidationMessageBuilder;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

@Component
public class PushKeyValidator {

    private static final int P256DH_KEY_BYTES = 65;
    private static final byte UNCOMPRESSED_POINT_PREFIX = 0x04;
    private static final int AUTH_SECRET_BYTES = 16;

    private final ValidationMessageBuilder validationMessageBuilder;

    public PushKeyValidator(ValidationMessageBuilder validationMessageBuilder) {
        this.validationMessageBuilder = validationMessageBuilder;
    }

    public void rejectInvalidKeys(PushSubscriptionKeysRequest keys) {
        List<String> invalidFieldNames = new ArrayList<>();
        if (!isUncompressedP256Key(decodeBase64Url(keys.p256dh()))) {
            invalidFieldNames.add("keys.p256dh");
        }
        if (!isAuthSecret(decodeBase64Url(keys.auth()))) {
            invalidFieldNames.add("keys.auth");
        }
        if (!invalidFieldNames.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, validationMessageBuilder.buildInvalidFieldNamesMessage(invalidFieldNames));
        }
    }

    private boolean isUncompressedP256Key(Optional<byte[]> decodedKey) {
        return decodedKey
                .filter(keyBytes -> keyBytes.length == P256DH_KEY_BYTES)
                .filter(keyBytes -> keyBytes[0] == UNCOMPRESSED_POINT_PREFIX)
                .isPresent();
    }

    private boolean isAuthSecret(Optional<byte[]> decodedSecret) {
        return decodedSecret.filter(secretBytes -> secretBytes.length == AUTH_SECRET_BYTES).isPresent();
    }

    private Optional<byte[]> decodeBase64Url(String encodedValue) {
        try {
            return Optional.of(Base64.getUrlDecoder().decode(encodedValue));
        } catch (IllegalArgumentException notBase64Url) {
            return Optional.empty();
        }
    }
}
