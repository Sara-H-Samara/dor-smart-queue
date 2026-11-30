package com.sara.backend.dtos.responses;

import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketDistance;
import com.sara.backend.entities.TicketStatus;

public record ActiveTicketResponse(
        String ticketCode,
        String serviceName,
        TicketStatus status,
        Integer position,
        Integer peopleAhead,
        Integer estimatedWaitMinutes,
        String counterName,
        boolean hasOpenCounter,
        TicketDistance distance,
        boolean turnIsNear,
        Integer alertAtPeopleAhead,
        Long millisecondsUntilNoShow,
        Integer noShowTimeoutSeconds
) {

    public static ActiveTicketResponse forWaitingTicket(
            Ticket ticket,
            int peopleAhead,
            Integer estimatedWaitMinutes,
            boolean hasOpenCounter,
            boolean turnIsNear,
            Integer alertAtPeopleAhead) {
        int position = peopleAhead + 1;
        return new ActiveTicketResponse(
                TicketResponse.formatTicketCode(ticket),
                ticket.getServiceType().getName(),
                ticket.getStatus(),
                position,
                peopleAhead,
                estimatedWaitMinutes,
                null,
                hasOpenCounter,
                ticket.getDistance(),
                turnIsNear,
                alertAtPeopleAhead,
                null,
                null);
    }

    public static ActiveTicketResponse forCalledTicket(
            Ticket ticket, Long millisecondsUntilNoShow, int noShowTimeoutSeconds) {
        return new ActiveTicketResponse(
                TicketResponse.formatTicketCode(ticket),
                ticket.getServiceType().getName(),
                ticket.getStatus(),
                null,
                null,
                null,
                ticket.getCounter() == null ? null : ticket.getCounter().getName(),
                true,
                ticket.getDistance(),
                false,
                null,
                millisecondsUntilNoShow,
                millisecondsUntilNoShow == null ? null : noShowTimeoutSeconds);
    }

    public static ActiveTicketResponse forMissedTicket(Ticket ticket) {
        return new ActiveTicketResponse(
                TicketResponse.formatTicketCode(ticket),
                ticket.getServiceType().getName(),
                ticket.getStatus(),
                null,
                null,
                null,
                null,
                false,
                ticket.getDistance(),
                false,
                null,
                null,
                null);
    }
}
