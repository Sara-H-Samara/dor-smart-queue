package com.sara.backend.dtos.responses;

import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;

import java.time.LocalDateTime;

public record CalledTicketResponse(
        Long id,
        String ticketCode,
        String studentName,
        TicketStatus status,
        LocalDateTime calledAt,
        String counterName,
        Long millisecondsUntilNoShow,
        Integer noShowTimeoutSeconds
) {

    public static CalledTicketResponse from(Ticket ticket) {
        return fromTicketAndCountdown(ticket, null, null);
    }

    public static CalledTicketResponse withNoShowCountdown(
            Ticket ticket, Long millisecondsUntilNoShow, int noShowTimeoutSeconds) {
        return fromTicketAndCountdown(
                ticket,
                millisecondsUntilNoShow,
                millisecondsUntilNoShow == null ? null : noShowTimeoutSeconds);
    }

    private static CalledTicketResponse fromTicketAndCountdown(
            Ticket ticket, Long millisecondsUntilNoShow, Integer noShowTimeoutSeconds) {
        return new CalledTicketResponse(
                ticket.getId(),
                TicketResponse.formatTicketCode(ticket),
                ticket.getStudent().getFullName(),
                ticket.getStatus(),
                ticket.getCalledAt(),
                ticket.getCounter() == null ? null : ticket.getCounter().getName(),
                millisecondsUntilNoShow,
                noShowTimeoutSeconds);
    }
}
