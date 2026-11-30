package com.sara.backend.notifications;

import com.sara.backend.dtos.responses.TicketResponse;
import com.sara.backend.entities.Ticket;

public record TurnBecameNearEvent(Long ticketId, Long studentId, String ticketCode, String serviceName) {

    public static TurnBecameNearEvent from(Ticket ticket) {
        return new TurnBecameNearEvent(
                ticket.getId(),
                ticket.getStudent().getId(),
                TicketResponse.formatTicketCode(ticket),
                ticket.getServiceType().getName());
    }
}
