package com.sara.backend.support;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;

public final class Rfc8291TestDecryptor {

    private static final int SALT_BYTES = 16;
    private static final int CONTENT_KEY_BYTES = 16;
    private static final int NONCE_BYTES = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final int COORDINATE_BYTES = 32;
    private static final byte LAST_RECORD_DELIMITER = 0x02;

    private Rfc8291TestDecryptor() {
    }

    public static byte[] decrypt(byte[] body, ECPrivateKey userAgentPrivateKey, byte[] userAgentPublicKey,
            byte[] authSecret) throws GeneralSecurityException {
        ByteBuffer bodyReader = ByteBuffer.wrap(body);
        byte[] salt = new byte[SALT_BYTES];
        bodyReader.get(salt);
        bodyReader.getInt();
        byte[] serverPublicKey = new byte[Byte.toUnsignedInt(bodyReader.get())];
        bodyReader.get(serverPublicKey);
        byte[] ciphertext = new byte[bodyReader.remaining()];
        bodyReader.get(ciphertext);

        KeyAgreement keyAgreement = KeyAgreement.getInstance("ECDH");
        keyAgreement.init(userAgentPrivateKey);
        keyAgreement.doPhase(toPublicKey(serverPublicKey), true);
        byte[] ecdhSecret = keyAgreement.generateSecret();

        byte[] authKey = hmacSha256(authSecret, ecdhSecret);
        byte[] keyInfo = concat(ascii("WebPush: info"), new byte[] {0}, userAgentPublicKey, serverPublicKey);
        byte[] inputKeyMaterial = hmacSha256(authKey, concat(keyInfo, new byte[] {1}));
        byte[] pseudoRandomKey = hmacSha256(salt, inputKeyMaterial);
        byte[] contentKey = Arrays.copyOf(hmacSha256(pseudoRandomKey,
                concat(ascii("Content-Encoding: aes128gcm"), new byte[] {0, 1})), CONTENT_KEY_BYTES);
        byte[] nonce = Arrays.copyOf(hmacSha256(pseudoRandomKey,
                concat(ascii("Content-Encoding: nonce"), new byte[] {0, 1})), NONCE_BYTES);

        Cipher aesGcm = Cipher.getInstance("AES/GCM/NoPadding");
        aesGcm.init(Cipher.DECRYPT_MODE,
                new SecretKeySpec(contentKey, "AES"), new GCMParameterSpec(GCM_TAG_BITS, nonce));
        byte[] paddedPlaintext = aesGcm.doFinal(ciphertext);
        int delimiterIndex = paddedPlaintext.length - 1;
        while (delimiterIndex >= 0 && paddedPlaintext[delimiterIndex] == 0) {
            delimiterIndex--;
        }
        if (delimiterIndex < 0 || paddedPlaintext[delimiterIndex] != LAST_RECORD_DELIMITER) {
            throw new GeneralSecurityException("The last record delimiter is missing.");
        }
        return Arrays.copyOf(paddedPlaintext, delimiterIndex);
    }

    public static ECPrivateKey toPrivateKey(byte[] privateScalar) throws GeneralSecurityException {
        return (ECPrivateKey) KeyFactory.getInstance("EC")
                .generatePrivate(new ECPrivateKeySpec(new BigInteger(1, privateScalar), p256Parameters()));
    }

    public static ECPublicKey toPublicKey(byte[] uncompressedPoint) throws GeneralSecurityException {
        BigInteger x = new BigInteger(1, Arrays.copyOfRange(uncompressedPoint, 1, 1 + COORDINATE_BYTES));
        BigInteger y = new BigInteger(1,
                Arrays.copyOfRange(uncompressedPoint, 1 + COORDINATE_BYTES, uncompressedPoint.length));
        return (ECPublicKey) KeyFactory.getInstance("EC")
                .generatePublic(new ECPublicKeySpec(new ECPoint(x, y), p256Parameters()));
    }

    public static byte[] toUncompressedPoint(ECPublicKey publicKey) {
        return concat(new byte[] {0x04},
                toFixedLength(publicKey.getW().getAffineX()), toFixedLength(publicKey.getW().getAffineY()));
    }

    public static ECParameterSpec p256Parameters() throws GeneralSecurityException {
        AlgorithmParameters parameters = AlgorithmParameters.getInstance("EC");
        parameters.init(new ECGenParameterSpec("secp256r1"));
        return parameters.getParameterSpec(ECParameterSpec.class);
    }

    private static byte[] toFixedLength(BigInteger coordinate) {
        byte[] coordinateBytes = coordinate.toByteArray();
        byte[] fixedLength = new byte[COORDINATE_BYTES];
        int copyLength = Math.min(coordinateBytes.length, COORDINATE_BYTES);
        System.arraycopy(coordinateBytes, coordinateBytes.length - copyLength,
                fixedLength, COORDINATE_BYTES - copyLength, copyLength);
        return fixedLength;
    }

    private static byte[] hmacSha256(byte[] key, byte[] message) throws GeneralSecurityException {
        Mac hmac = Mac.getInstance("HmacSHA256");
        hmac.init(new SecretKeySpec(key, "HmacSHA256"));
        return hmac.doFinal(message);
    }

    private static byte[] ascii(String text) {
        return text.getBytes(StandardCharsets.US_ASCII);
    }

    private static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream joined = new ByteArrayOutputStream();
        for (byte[] part : parts) {
            joined.writeBytes(part);
        }
        return joined.toByteArray();
    }
}
