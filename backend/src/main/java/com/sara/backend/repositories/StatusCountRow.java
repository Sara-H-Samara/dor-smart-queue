package com.sara.backend.repositories;

import com.sara.backend.entities.TicketStatus;

public record StatusCountRow(TicketStatus status, long ticketCount) {
}
