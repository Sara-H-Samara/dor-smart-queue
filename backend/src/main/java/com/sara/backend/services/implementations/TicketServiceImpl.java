package com.sara.backend.services.implementations;

import com.sara.backend.dtos.requests.TakeTicketRequest;
import com.sara.backend.dtos.responses.ActiveTicketResponse;
import com.sara.backend.dtos.responses.TicketResponse;
import com.sara.backend.entities.ServiceType;
import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketDistance;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.entities.User;
import com.sara.backend.repositories.FinishedTicketRow;
import com.sara.backend.repositories.ServiceTypeRepository;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.services.AutoNoShowPolicy;
import com.sara.backend.services.EstimatedWaitCalculator;
import com.sara.backend.services.OpenCounterFinder;
import com.sara.backend.services.TicketService;
import com.sara.backend.services.TurnAlertPolicy;
import com.sara.backend.streams.QueueChangeAnnouncer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class TicketServiceImpl implements TicketService {

    private static final TicketDistance DISTANCE_WHEN_NOT_CHOSEN = TicketDistance.NEAR;
    private static final Duration MISSED_TICKET_DISPLAY_TIME = Duration.ofMinutes(30);

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ServiceTypeRepository serviceTypeRepository;

    @Autowired
    private OpenCounterFinder openCounterFinder;

    @Autowired
    private TurnAlertPolicy turnAlertPolicy;

    @Autowired
    private EstimatedWaitCalculator estimatedWaitCalculator;

    @Autowired
    private QueueChangeAnnouncer queueChangeAnnouncer;

    @Autowired
    private AutoNoShowPolicy autoNoShowPolicy;

    @Override
    @Transactional
    public TicketResponse takeTicket(String email, TakeTicketRequest request) {
        Long serviceId = request.serviceId();

        Long studentId = findStudentIdOrThrow(email);
        User student = userRepository.findByIdWithWriteLock(studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));

        LocalDate today = LocalDate.now();
        if (ticketRepository.existsByStudentIdAndTicketDateAndStatusIn(
                student.getId(), today, TicketStatus.ACTIVE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have an active ticket.");
        }

        ServiceType serviceType = serviceTypeRepository.findByIdWithWriteLock(serviceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found."));
        if (!serviceType.isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This service is not available.");
        }
        if (!openCounterFinder.hasOpenCounter(serviceId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "No counter is open for " + serviceType.getName() + " right now.");
        }

        Integer lastNumberToday = ticketRepository.findHighestNumberForDay(serviceId, today);

        Ticket ticket = new Ticket();
        ticket.setStudent(student);
        ticket.setServiceType(serviceType);
        ticket.setNumber((lastNumberToday == null ? 0 : lastNumberToday) + 1);
        ticket.setTicketDate(today);
        ticket.setStatus(TicketStatus.WAITING);
        ticket.setDistance(request.distance() == null ? DISTANCE_WHEN_NOT_CHOSEN : request.distance());

        try {
            Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
            queueChangeAnnouncer.announceTicketChanged(serviceId);
            return TicketResponse.from(savedTicket);
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Please try again.");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public ActiveTicketResponse getActiveTicket(String email) {
        Long studentId = findStudentIdOrThrow(email);
        return findActiveTicket(studentId)
                .map(this::responseForActiveTicket)
                .or(() -> findRecentlyMissedTicket(studentId).map(ActiveTicketResponse::forMissedTicket))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "You do not have an active ticket."));
    }

    private ActiveTicketResponse responseForActiveTicket(Ticket ticket) {
        if (ticket.getStatus() == TicketStatus.CALLED) {
            return ActiveTicketResponse.forCalledTicket(
                    ticket,
                    autoNoShowPolicy.millisecondsUntilNoShow(ticket.getCalledAt(), LocalDateTime.now()),
                    autoNoShowPolicy.timeoutSeconds());
        }

        Long serviceId = ticket.getServiceType().getId();
        int peopleAhead = (int) ticketRepository.countWaitingAhead(
                serviceId, ticket.getTicketDate(), ticket.getNumber());
        int openCounterCount = openCounterFinder.countOpenCounters(serviceId);
        boolean hasOpenCounter = openCounterCount > 0;
        boolean turnIsNear = hasOpenCounter
                && turnAlertPolicy.isTurnNear(peopleAhead, ticket.getDistance(), openCounterCount);
        Integer estimatedWaitMinutes = hasOpenCounter
                ? estimateWaitMinutes(ticket, peopleAhead, openCounterCount)
                : null;
        Integer alertAtPeopleAhead = hasOpenCounter
                ? turnAlertPolicy.alertAtPeopleAheadFor(ticket.getDistance(), openCounterCount)
                : null;
        return ActiveTicketResponse.forWaitingTicket(
                ticket,
                peopleAhead,
                estimatedWaitMinutes,
                hasOpenCounter,
                turnIsNear,
                alertAtPeopleAhead);
    }

    @Override
    @Transactional
    public void cancelActiveTicket(String email) {
        Long studentId = findStudentIdOrThrow(email);
        userRepository.findByIdWithWriteLock(studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
        Ticket ticket = ticketRepository.findActiveTicketOfStudentWithWriteLock(
                        studentId, LocalDate.now(), TicketStatus.ACTIVE_STATUSES)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "You do not have an active ticket."));

        if (!ticket.getStatus().canChangeTo(TicketStatus.CANCELLED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A called ticket cannot be cancelled.");
        }

        ticket.setStatus(TicketStatus.CANCELLED);
        ticketRepository.save(ticket);
        queueChangeAnnouncer.announceTicketChanged(ticket.getServiceType().getId());
    }

    private int estimateWaitMinutes(Ticket ticket, int peopleAhead, int openCounterCount) {
        List<Duration> recentServiceDurations = ticketRepository
                .findRecentFinishedTicketRowsOfService(
                        ticket.getServiceType().getId(),
                        estimatedWaitCalculator.earliestCountedFinishTime(LocalDateTime.now()),
                        PageRequest.of(0, estimatedWaitCalculator.recentTicketCount()))
                .stream()
                .map(FinishedTicketRow::serviceDuration)
                .toList();
        return estimatedWaitCalculator.estimateWaitMinutes(peopleAhead + 1, openCounterCount, recentServiceDurations);
    }

    private Long findStudentIdOrThrow(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."))
                .getId();
    }

    private Optional<Ticket> findActiveTicket(Long studentId) {
        return ticketRepository.findFirstByStudentIdAndTicketDateAndStatusIn(
                studentId, LocalDate.now(), TicketStatus.ACTIVE_STATUSES);
    }

    private Optional<Ticket> findRecentlyMissedTicket(Long studentId) {
        return ticketRepository.findFirstByStudentIdAndStatusAndCalledAtAfterOrderByCalledAtDesc(
                        studentId, TicketStatus.NO_SHOW, LocalDateTime.now().minus(MISSED_TICKET_DISPLAY_TIME))
                .filter(missedTicket -> !hasNewerTicket(studentId, missedTicket));
    }

    private boolean hasNewerTicket(Long studentId, Ticket ticket) {
        return ticketRepository.existsTicketOfStudentCreatedAfter(studentId, ticket.getCreatedAt(), ticket.getId());
    }
}
