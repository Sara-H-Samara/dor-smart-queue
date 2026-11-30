package com.sara.backend.exceptions;

import org.springframework.stereotype.Component;
import org.springframework.validation.FieldError;

import java.util.List;
import java.util.stream.Collectors;

@Component
public class ValidationMessageBuilder {

    public String buildInvalidFieldsMessage(List<FieldError> fieldErrors) {
        return buildInvalidFieldNamesMessage(fieldErrors.stream().map(FieldError::getField).toList());
    }

    public String buildInvalidFieldNamesMessage(List<String> fieldNames) {
        String joinedFieldNames = fieldNames.stream()
                .distinct()
                .sorted()
                .collect(Collectors.joining(", "));
        return "Invalid value for: " + joinedFieldNames + ".";
    }
}
