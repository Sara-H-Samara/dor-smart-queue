package com.sara.backend.notifications.push;

import com.sara.backend.services.Base64UrlDecoder;
import com.zerodeplibs.webpush.VAPIDKeyPair;
import com.zerodeplibs.webpush.VAPIDKeyPairs;
import com.zerodeplibs.webpush.key.PrivateKeySources;
import com.zerodeplibs.webpush.key.PublicKeySources;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

@Component
public class VapidKeyLoader {

    public static final String PUBLIC_KEY_VARIABLE = "DOR_PUSH_VAPID_PUBLIC_KEY";
    public static final String PRIVATE_KEY_VARIABLE = "DOR_PUSH_VAPID_PRIVATE_KEY";
    public static final String SUBJECT_VARIABLE = "DOR_PUSH_VAPID_SUBJECT";

    static final String PUSH_OFF_MESSAGE = "Web Push is off: set " + PUBLIC_KEY_VARIABLE + ", "
            + PRIVATE_KEY_VARIABLE + " and " + SUBJECT_VARIABLE + " to turn it on.";

    private static final Logger LOGGER = LoggerFactory.getLogger(VapidKeyLoader.class);
    private static final byte[] P256_PUBLIC_KEY_INFO_PREFIX =
            HexFormat.of().parseHex("3059301306072a8648ce3d020106082a8648ce3d030107034200");
    private static final int UNCOMPRESSED_POINT_BYTES = 65;
    private static final byte UNCOMPRESSED_POINT_PREFIX = 0x04;
    private static final int P256_FIELD_SIZE_BITS = 256;
    private static final byte[] PAIR_CHECK_MESSAGE = "dor-vapid-pair-check".getBytes(StandardCharsets.UTF_8);

    private final Optional<VapidCredentials> credentials;

    public VapidKeyLoader(VapidSettings vapidSettings) {
        this.credentials = load(vapidSettings);
    }

    public Optional<VapidCredentials> credentials() {
        return credentials;
    }

    private Optional<VapidCredentials> load(VapidSettings vapidSettings) {
        List<String> missingVariables = missingVariables(vapidSettings);
        if (missingVariables.size() == 3) {
            LOGGER.warn(PUSH_OFF_MESSAGE);
            return Optional.empty();
        }
        if (!missingVariables.isEmpty()) {
            throw new IllegalStateException(
                    "Web Push is set up only partly. Missing: " + String.join(", ", missingVariables) + ".");
        }
        String subject = vapidSettings.subject().trim();
        if (!subject.startsWith("mailto:") && !subject.startsWith("https://")) {
            throw new IllegalStateException(SUBJECT_VARIABLE + " must start with mailto: or https://.");
        }
        String publicKeyText = vapidSettings.publicKey().trim();
        ECPublicKey publicKey = parsePublicKey(publicKeyText);
        ECPrivateKey privateKey = parsePrivateKey(vapidSettings.privateKey().trim());
        rejectMismatchedPair(privateKey, publicKey);
        VAPIDKeyPair keyPair = VAPIDKeyPairs.of(
                PrivateKeySources.ofECPrivateKey(privateKey), PublicKeySources.ofECPublicKey(publicKey));
        return Optional.of(new VapidCredentials(keyPair, subject, publicKeyText));
    }

    private List<String> missingVariables(VapidSettings vapidSettings) {
        List<String> missingVariables = new ArrayList<>();
        if (isBlank(vapidSettings.publicKey())) {
            missingVariables.add(PUBLIC_KEY_VARIABLE);
        }
        if (isBlank(vapidSettings.privateKey())) {
            missingVariables.add(PRIVATE_KEY_VARIABLE);
        }
        if (isBlank(vapidSettings.subject())) {
            missingVariables.add(SUBJECT_VARIABLE);
        }
        return missingVariables;
    }

    private ECPublicKey parsePublicKey(String publicKeyText) {
        IllegalStateException invalidPublicKey =
                new IllegalStateException(PUBLIC_KEY_VARIABLE + " is not a valid P-256 public key in base64url.");
        byte[] point = Base64UrlDecoder.decode(publicKeyText).orElseThrow(() -> invalidPublicKey);
        if (point.length != UNCOMPRESSED_POINT_BYTES || point[0] != UNCOMPRESSED_POINT_PREFIX) {
            throw invalidPublicKey;
        }
        byte[] publicKeyInfo = new byte[P256_PUBLIC_KEY_INFO_PREFIX.length + point.length];
        System.arraycopy(P256_PUBLIC_KEY_INFO_PREFIX, 0, publicKeyInfo, 0, P256_PUBLIC_KEY_INFO_PREFIX.length);
        System.arraycopy(point, 0, publicKeyInfo, P256_PUBLIC_KEY_INFO_PREFIX.length, point.length);
        try {
            return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(publicKeyInfo));
        } catch (GeneralSecurityException | ClassCastException notAPublicKey) {
            throw invalidPublicKey;
        }
    }

    private ECPrivateKey parsePrivateKey(String privateKeyText) {
        IllegalStateException invalidPrivateKey = new IllegalStateException(
                PRIVATE_KEY_VARIABLE + " is not a valid P-256 private key in base64url PKCS#8.");
        byte[] keyBytes = Base64UrlDecoder.decode(privateKeyText).orElseThrow(() -> invalidPrivateKey);
        try {
            ECPrivateKey privateKey = (ECPrivateKey) KeyFactory.getInstance("EC")
                    .generatePrivate(new PKCS8EncodedKeySpec(keyBytes));
            if (privateKey.getParams().getCurve().getField().getFieldSize() != P256_FIELD_SIZE_BITS) {
                throw invalidPrivateKey;
            }
            return privateKey;
        } catch (GeneralSecurityException | ClassCastException notAPrivateKey) {
            throw invalidPrivateKey;
        }
    }

    private void rejectMismatchedPair(ECPrivateKey privateKey, ECPublicKey publicKey) {
        IllegalStateException mismatchedPair = new IllegalStateException(
                PUBLIC_KEY_VARIABLE + " does not belong to " + PRIVATE_KEY_VARIABLE + ".");
        try {
            Signature signer = Signature.getInstance("SHA256withECDSA");
            signer.initSign(privateKey);
            signer.update(PAIR_CHECK_MESSAGE);
            byte[] signature = signer.sign();
            Signature verifier = Signature.getInstance("SHA256withECDSA");
            verifier.initVerify(publicKey);
            verifier.update(PAIR_CHECK_MESSAGE);
            if (!verifier.verify(signature)) {
                throw mismatchedPair;
            }
        } catch (GeneralSecurityException pairCheckFailure) {
            throw mismatchedPair;
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
