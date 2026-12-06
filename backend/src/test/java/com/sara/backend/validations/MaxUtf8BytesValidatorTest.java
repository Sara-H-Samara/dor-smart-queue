package com.sara.backend.validations;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("Maximum UTF-8 bytes validation")
class MaxUtf8BytesValidatorTest {

    private static final String EMOJI_OF_FOUR_BYTES = "😀";

    private static final ValidatorFactory validatorFactory = Validation.buildDefaultValidatorFactory();
    private static final Validator validator = validatorFactory.getValidator();

    private record TextOfAtMost72Bytes(@MaxUtf8Bytes(72) String text) {
    }

    @AfterAll
    static void closeValidatorFactory() {
        validatorFactory.close();
    }

    private static boolean isAccepted(String text) {
        return validator.validate(new TextOfAtMost72Bytes(text)).isEmpty();
    }

    @Test
    @DisplayName("A missing text is valid")
    void isValid_withNull_returnsTrue() {
        assertTrue(isAccepted(null));
    }

    @Test
    @DisplayName("A text of exactly the limit in bytes is valid")
    void isValid_withTextOfExactlyTheLimit_returnsTrue() {
        assertTrue(isAccepted(EMOJI_OF_FOUR_BYTES.repeat(18)));
    }

    @Test
    @DisplayName("A text one byte over the limit is not valid")
    void isValid_withTextOneByteOverTheLimit_returnsFalse() {
        assertFalse(isAccepted(EMOJI_OF_FOUR_BYTES.repeat(18) + "a"));
    }

    @Test
    @DisplayName("A text with 19 four-byte characters is not valid")
    void isValid_withNineteenFourByteCharacters_returnsFalse() {
        assertFalse(isAccepted(EMOJI_OF_FOUR_BYTES.repeat(19)));
    }
}
