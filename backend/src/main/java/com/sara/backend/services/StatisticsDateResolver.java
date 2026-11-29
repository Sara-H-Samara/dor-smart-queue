package com.sara.backend.services;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

@Component
public class StatisticsDateResolver {

    static final String INVALID_DATE_MESSAGE = "Date must be a real date in the form YYYY-MM-DD.";
    static final String FUTURE_DATE_MESSAGE = "The date cannot be in the future.";

    public LocalDate resolveRequestedDate(String requestedDate) {
        LocalDate today = LocalDate.now();
        if (requestedDate == null) {
            return today;
        }
        LocalDate date = parseOrThrow(requestedDate);
        if (date.isAfter(today)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, FUTURE_DATE_MESSAGE);
        }
        return date;
    }

    private LocalDate parseOrThrow(String requestedDate) {
        try {
            return LocalDate.parse(requestedDate);
        } catch (DateTimeParseException invalidDate) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, INVALID_DATE_MESSAGE);
        }
    }
}
