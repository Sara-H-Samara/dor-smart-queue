package com.sara.backend.notifications;

import com.sara.backend.entities.Ticket;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.services.OpenCounterFinder;
import com.sara.backend.services.TurnAlertPolicy;
import com.sara.backend.streams.QueueChangeKind;
import com.sara.backend.streams.QueueChangedEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Component
public class NearTurnDetector {

    private final TicketRepository ticketRepository;
    private final OpenCounterFinder openCounterFinder;
    private final TurnAlertPolicy turnAlertPolicy;
    private final ApplicationEventPublisher eventPublisher;
    private final NearTurnDetectionExecutor nearTurnDetectionExecutor;
    private final TransactionTemplate transactionTemplate;

    public NearTurnDetector(
            TicketRepository ticketRepository,
            OpenCounterFinder openCounterFinder,
            TurnAlertPolicy turnAlertPolicy,
            ApplicationEventPublisher eventPublisher,
            NearTurnDetectionExecutor nearTurnDetectionExecutor,
            PlatformTransactionManager transactionManager) {
        this.ticketRepository = ticketRepository;
        this.openCounterFinder = openCounterFinder;
        this.turnAlertPolicy = turnAlertPolicy;
        this.eventPublisher = eventPublisher;
        this.nearTurnDetectionExecutor = nearTurnDetectionExecutor;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void scheduleDetectionAfterCommit(QueueChangedEvent event) {
        nearTurnDetectionExecutor.execute(() -> detectNearTurns(event));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void scheduleDetectionAfterSubscriptionSaved(PushSubscriptionSavedEvent event) {
        nearTurnDetectionExecutor.execute(() -> detectNearTurnOfStudent(event.studentId()));
    }

    private void detectNearTurns(QueueChangedEvent event) {
        transactionTemplate.executeWithoutResult(
                transactionStatus -> serviceIdsToCheck(event).forEach(this::claimNewlyNearTickets));
    }

    private void detectNearTurnOfStudent(Long studentId) {
        transactionTemplate.executeWithoutResult(transactionStatus -> ticketRepository
                .findServiceIdOfWaitingTicket(studentId, LocalDate.now())
                .ifPresent(this::claimNewlyNearTickets));
    }

    private Set<Long> serviceIdsToCheck(QueueChangedEvent event) {
        if (event.kind() == QueueChangeKind.CONFIGURATION_CHANGED) {
            return openCounterFinder.findServiceIdsWithOpenCounter();
        }
        return Set.of(event.serviceId());
    }

    private void claimNewlyNearTickets(Long serviceId) {
        int openCounterCount = openCounterFinder.countOpenCounters(serviceId);
        if (openCounterCount < 1) {
            return;
        }
        List<Ticket> firstWaitingTickets = ticketRepository.findByServiceTypeIdAndTicketDateAndStatusOrderByNumberAsc(
                serviceId,
                LocalDate.now(),
                TicketStatus.WAITING,
                PageRequest.of(0, turnAlertPolicy.largestAlertAtPeopleAhead(openCounterCount) + 1));
        for (int peopleAhead = 0; peopleAhead < firstWaitingTickets.size(); peopleAhead++) {
            Ticket waitingTicket = firstWaitingTickets.get(peopleAhead);
            if (waitingTicket.getNearAlertClaimedAt() == null
                    && turnAlertPolicy.isTurnNear(peopleAhead, waitingTicket.getDistance(), openCounterCount)
                    && ticketRepository.claimNearAlertForSubscribedStudent(
                            waitingTicket.getId(), LocalDateTime.now()) == 1) {
                eventPublisher.publishEvent(TurnBecameNearEvent.from(waitingTicket));
            }
        }
    }
}
