package com.sara.backend.services.implementations;

import com.sara.backend.dtos.responses.CalledTicketResponse;
import com.sara.backend.dtos.responses.WaitingListResponse;
import com.sara.backend.dtos.responses.WaitingTicketResponse;
import com.sara.backend.entities.Counter;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.repositories.CounterRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.services.AutoNoShowPolicy;
import com.sara.backend.services.StaffDeskService;
import com.sara.backend.streams.QueueChangeAnnouncer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class StaffDeskServiceImpl implements StaffDeskService {

    private static final int WAITING_LIST_LIMIT = 20;

    @Autowired
    private CounterRepository counterRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private QueueChangeAnnouncer queueChangeAnnouncer;

    @Autowired
    private AutoNoShowPolicy autoNoShowPolicy;

    @Override
    @Transactional
    public Optional<CalledTicketResponse> callNextStudent(Long counterId) {
        Counter counter = counterRepository.findByIdWithWriteLock(counterId)
                .orElseThrow(this::counterNotFound);
        rejectUnavailableCounter(counter);

        if (ticketRepository.existsByCounterIdAndTicketDateAndStatus(
                counterId, LocalDate.now(), TicketStatus.CALLED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This counter is already serving a student.");
        }

        List<Ticket> oldestWaitingTickets = ticketRepository.findOldestWaitingTicketSkippingLocked(
                counter.getServiceType().getId(), LocalDate.now(), PageRequest.of(0, 1));
        if (oldestWaitingTickets.isEmpty()) {
            return Optional.empty();
        }

        Ticket ticket = oldestWaitingTickets.get(0);
        ticket.setStatus(TicketStatus.CALLED);
        ticket.setCounter(counter);
        ticket.setCalledAt(LocalDateTime.now());
        Ticket calledTicket = ticketRepository.save(ticket);
        queueChangeAnnouncer.announceTicketChanged(calledTicket.getServiceType().getId());
        return Optional.of(toResponseWithNoShowCountdown(calledTicket));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<CalledTicketResponse> findCurrentStudent(Long counterId) {
        if (!counterRepository.existsById(counterId)) {
            throw counterNotFound();
        }
        return ticketRepository.findFirstByCounterIdAndTicketDateAndStatusOrderByCalledAtDesc(
                        counterId, LocalDate.now(), TicketStatus.CALLED)
                .map(this::toResponseWithNoShowCountdown);
    }

    @Override
    @Transactional(readOnly = true)
    public WaitingListResponse listWaitingTickets(Long counterId) {
        Counter counter = counterRepository.findById(counterId).orElseThrow(this::counterNotFound);
        Long serviceId = counter.getServiceType().getId();
        LocalDate today = LocalDate.now();

        long waitingCount = ticketRepository.countByServiceTypeIdAndTicketDateAndStatus(
                serviceId, today, TicketStatus.WAITING);
        List<WaitingTicketResponse> firstWaitingTickets = ticketRepository
                .findByServiceTypeIdAndTicketDateAndStatusOrderByNumberAsc(
                        serviceId, today, TicketStatus.WAITING, PageRequest.of(0, WAITING_LIST_LIMIT))
                .stream()
                .map(WaitingTicketResponse::from)
                .toList();
        return new WaitingListResponse(waitingCount, firstWaitingTickets);
    }

    @Override
    @Transactional
    public CalledTicketResponse markTicketDone(Long ticketId) {
        return changeStatusOfCalledTicket(ticketId, TicketStatus.DONE, "Only a called ticket can be marked done.");
    }

    @Override
    @Transactional
    public CalledTicketResponse markTicketNoShow(Long ticketId) {
        return changeStatusOfCalledTicket(
                ticketId, TicketStatus.NO_SHOW, "Only a called ticket can be marked as no-show.");
    }

    @Override
    @Transactional
    public boolean markTicketNoShowIfStillCalled(Long ticketId) {
        return ticketRepository.findByIdWithWriteLock(ticketId)
                .flatMap(lockedTicket -> changeStatusIfCalled(lockedTicket, TicketStatus.NO_SHOW))
                .isPresent();
    }

    private CalledTicketResponse changeStatusOfCalledTicket(
            Long ticketId, TicketStatus newStatus, String rejectionMessage) {
        Ticket lockedTicket = ticketRepository.findByIdWithWriteLock(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found."));
        Ticket changedTicket = changeStatusIfCalled(lockedTicket, newStatus)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, rejectionMessage));
        return CalledTicketResponse.from(changedTicket);
    }

    private Optional<Ticket> changeStatusIfCalled(Ticket lockedTicket, TicketStatus newStatus) {
        if (!lockedTicket.getStatus().canChangeTo(newStatus)) {
            return Optional.empty();
        }
        lockedTicket.setStatus(newStatus);
        if (newStatus == TicketStatus.DONE) {
            lockedTicket.setFinishedAt(LocalDateTime.now());
        }
        Ticket changedTicket = ticketRepository.save(lockedTicket);
        queueChangeAnnouncer.announceTicketChanged(changedTicket.getServiceType().getId());
        return Optional.of(changedTicket);
    }

    private CalledTicketResponse toResponseWithNoShowCountdown(Ticket calledTicket) {
        return CalledTicketResponse.withNoShowCountdown(
                calledTicket,
                autoNoShowPolicy.millisecondsUntilNoShow(calledTicket.getCalledAt(), LocalDateTime.now()),
                autoNoShowPolicy.timeoutSeconds());
    }

    private ResponseStatusException counterNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Counter not found.");
    }

    private void rejectUnavailableCounter(Counter counter) {
        if (!counter.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This counter is not active.");
        }
        if (!counter.getServiceType().isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The service of this counter is not active.");
        }
    }
}
