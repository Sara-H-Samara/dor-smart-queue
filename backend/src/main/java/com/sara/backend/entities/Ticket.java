package com.sara.backend.entities;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "tickets",
        uniqueConstraints = @UniqueConstraint(columnNames = {"service_type_id", "ticket_date", "number"}),
        indexes = {
                @Index(name = "idx_tickets_student_date", columnList = "student_id, ticket_date"),
                @Index(name = "idx_tickets_status_called_at", columnList = "status, called_at"),
                @Index(name = "idx_tickets_date_status", columnList = "ticket_date, status"),
                @Index(name = "idx_tickets_service_finished_at", columnList = "service_type_id, finished_at")
        }
)
public class Ticket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "service_type_id", nullable = false)
    private ServiceType serviceType;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @Column(nullable = false)
    private int number;

    @Column(name = "ticket_date", nullable = false)
    private LocalDate ticketDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "counter_id")
    private Counter counter;

    @Column(name = "called_at")
    private LocalDateTime calledAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TicketStatus status = TicketStatus.WAITING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, columnDefinition = "varchar(20) not null default 'NEAR'")
    private TicketDistance distance = TicketDistance.NEAR;

    @Column(name = "near_alert_claimed_at")
    private LocalDateTime nearAlertClaimedAt;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }

    public ServiceType getServiceType() { return serviceType; }
    public void setServiceType(ServiceType serviceType) { this.serviceType = serviceType; }

    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }

    public int getNumber() { return number; }
    public void setNumber(int number) { this.number = number; }

    public LocalDate getTicketDate() { return ticketDate; }
    public void setTicketDate(LocalDate ticketDate) { this.ticketDate = ticketDate; }

    public TicketStatus getStatus() { return status; }
    public void setStatus(TicketStatus status) { this.status = status; }

    public TicketDistance getDistance() { return distance; }
    public void setDistance(TicketDistance distance) { this.distance = distance; }

    public Counter getCounter() { return counter; }
    public void setCounter(Counter counter) { this.counter = counter; }

    public LocalDateTime getCalledAt() { return calledAt; }
    public void setCalledAt(LocalDateTime calledAt) { this.calledAt = calledAt; }

    public LocalDateTime getFinishedAt() { return finishedAt; }
    public void setFinishedAt(LocalDateTime finishedAt) { this.finishedAt = finishedAt; }

    public LocalDateTime getNearAlertClaimedAt() { return nearAlertClaimedAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
