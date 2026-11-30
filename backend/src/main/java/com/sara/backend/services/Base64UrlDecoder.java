package com.sara.backend.services;

import java.util.Base64;
import java.util.Optional;

public final class Base64UrlDecoder {

    private Base64UrlDecoder() {
    }

    public static Optional<byte[]> decode(String encodedValue) {
        try {
            return Optional.of(Base64.getUrlDecoder().decode(encodedValue));
        } catch (IllegalArgumentException notBase64Url) {
            return Optional.empty();
        }
    }
}
