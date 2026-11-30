package com.sara.backend.repositories;

import com.sara.backend.entities.PushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

    @Modifying
    @Query(value = "insert into push_subscriptions (user_id, endpoint, p256dh_key, auth_key, registered_at)"
            + " values (:userId, :endpoint, :p256dhKey, :authKey, :registeredAt)"
            + " on conflict (endpoint) do update set user_id = excluded.user_id,"
            + " p256dh_key = excluded.p256dh_key, auth_key = excluded.auth_key,"
            + " registered_at = excluded.registered_at",
            nativeQuery = true)
    void saveOrMoveSubscription(
            @Param("userId") Long userId,
            @Param("endpoint") String endpoint,
            @Param("p256dhKey") String p256dhKey,
            @Param("authKey") String authKey,
            @Param("registeredAt") LocalDateTime registeredAt);

    @Modifying
    @Query(value = "delete from push_subscriptions where user_id = :userId and id not in ("
            + "select id from push_subscriptions where user_id = :userId"
            + " order by registered_at desc, id desc limit :limit)",
            nativeQuery = true)
    int deleteBeyondNewest(@Param("userId") Long userId, @Param("limit") int limit);

    @Modifying
    @Query("delete from PushSubscription s where s.endpoint = :endpoint and s.user.id = :userId")
    int deleteByEndpointAndUserId(@Param("endpoint") String endpoint, @Param("userId") Long userId);

    @Modifying
    @Query("delete from PushSubscription s where s.user.id = :userId")
    int deleteByUserId(@Param("userId") Long userId);

    long countByUserId(Long userId);
}
