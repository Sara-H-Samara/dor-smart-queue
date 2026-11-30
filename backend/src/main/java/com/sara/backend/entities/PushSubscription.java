package com.sara.backend.entities;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDateTime;

@Entity
@Table(name = "push_subscriptions")
public class PushSubscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private User user;

    @Column(nullable = false, unique = true, length = 1024)
    private String endpoint;

    @Column(name = "p256dh_key", nullable = false, length = 100)
    private String p256dhKey;

    @Column(name = "auth_key", nullable = false, length = 50)
    private String authKey;

    @Column(name = "registered_at", nullable = false)
    private LocalDateTime registeredAt;

    @Column(name = "last_success_at")
    private LocalDateTime lastSuccessAt;

    public Long getId() { return id; }

    public User getUser() { return user; }

    public String getEndpoint() { return endpoint; }

    public String getP256dhKey() { return p256dhKey; }

    public String getAuthKey() { return authKey; }

    public LocalDateTime getRegisteredAt() { return registeredAt; }

    public LocalDateTime getLastSuccessAt() { return lastSuccessAt; }
}
