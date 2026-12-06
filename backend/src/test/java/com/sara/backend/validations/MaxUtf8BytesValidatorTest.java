package com.sara.backend.validations;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("Maximum UTF-8 bytes validation")
class MaxUtf8BytesValidatorTest {

    private static final String EMOJI_OF_FOUR_BYTES = "😀";

    private final MaxUtf8BytesValidator validator = validatorWithLimit(72);

    private static MaxUtf8BytesValidator validatorWithLimit(int limit) {
        MaxUtf8BytesValidator createdValidator = new MaxUtf8BytesValidator();
        createdValidator.initialize(new MaxUtf8Bytes() {
            @Override
            public int value() {
                return limit;
            }

            @Override
            public String message() {
                return "";
            }

            @Override
            public Class<?>[] groups() {
                return new Class<?>[0];
            }

            @Override
            @SuppressWarnings("unchecked")
            public Class<? extends jakarta.validation.Payload>[] payload() {
                return new Class[0];
            }

            @Override
            public Class<? extends java.lang.annotation.Annotation> annotationType() {
                return MaxUtf8Bytes.class;
            }
        });
        return createdValidator;
    }

    @Test
    @DisplayName("A missing text is valid")
    void isValid_withNull_returnsTrue() {
        assertTrue(validator.isValid(null, null));
    }

    @Test
    @DisplayName("A text of exactly the limit in bytes is valid")
    void isValid_withTextOfExactlyTheLimit_returnsTrue() {
        assertTrue(validator.isValid(EMOJI_OF_FOUR_BYTES.repeat(18), null));
    }

    @Test
    @DisplayName("A text one byte over the limit is not valid")
    void isValid_withTextOneByteOverTheLimit_returnsFalse() {
        assertFalse(validator.isValid(EMOJI_OF_FOUR_BYTES.repeat(18) + "a", null));
    }

    @Test
    @DisplayName("A text with 19 four-byte characters is not valid")
    void isValid_withNineteenFourByteCharacters_returnsFalse() {
        assertFalse(validator.isValid(EMOJI_OF_FOUR_BYTES.repeat(19), null));
    }
}
