package com.sara.backend.support;

import com.sara.backend.notifications.push.VapidSettings;

import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;

public record VapidTestKeys(String publicKey, String privateKey) {

    public static final String TEST_SUBJECT = "mailto:test@example.com";

    public static VapidTestKeys generate() throws GeneralSecurityException {
        KeyPairGenerator keyPairGenerator = KeyPairGenerator.getInstance("EC");
        keyPairGenerator.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair keyPair = keyPairGenerator.generateKeyPair();
        Base64.Encoder base64Url = Base64.getUrlEncoder().withoutPadding();
        return new VapidTestKeys(
                base64Url.encodeToString(Rfc8291TestDecryptor.toUncompressedPoint((ECPublicKey) keyPair.getPublic())),
                base64Url.encodeToString(keyPair.getPrivate().getEncoded()));
    }

    public VapidSettings settings() {
        return new VapidSettings(publicKey, privateKey, TEST_SUBJECT);
    }
}
