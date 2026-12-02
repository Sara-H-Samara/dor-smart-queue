package com.sara.backend.services.implementations;

import com.sara.backend.dtos.requests.PushSubscriptionRemoveRequest;
import com.sara.backend.dtos.requests.PushSubscriptionRequest;
import com.sara.backend.entities.Role;
import com.sara.backend.entities.User;
import com.sara.backend.notifications.PushSubscriptionSavedEvent;
import com.sara.backend.repositories.PushSubscriptionRepository;
import com.sara.backend.repositories.UserRepository;
import com.sara.backend.services.PushEndpointPolicy;
import com.sara.backend.services.PushKeyValidator;
import com.sara.backend.services.PushSubscriptionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
public class PushSubscriptionServiceImpl implements PushSubscriptionService {

    static final int DEVICE_LIMIT = 5;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    @Autowired
    private PushEndpointPolicy pushEndpointPolicy;

    @Autowired
    private PushKeyValidator pushKeyValidator;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public void saveSubscription(String email, PushSubscriptionRequest request) {
        pushEndpointPolicy.rejectUnlessAllowed(request.endpoint());
        pushKeyValidator.rejectInvalidKeys(request.keys());
        User lockedUser = userRepository.findByEmailWithWriteLock(email).orElseThrow(this::userNotFound);
        if (lockedUser.getRole() != Role.STUDENT) {
            throw new AccessDeniedException("Only a student can save a push subscription.");
        }

        pushSubscriptionRepository.saveOrMoveSubscription(
                lockedUser.getId(),
                request.endpoint(),
                request.keys().p256dh(),
                request.keys().auth(),
                LocalDateTime.now());
        pushSubscriptionRepository.deleteBeyondNewest(lockedUser.getId(), DEVICE_LIMIT);
        eventPublisher.publishEvent(new PushSubscriptionSavedEvent(lockedUser.getId()));
    }

    @Override
    @Transactional
    public void removeSubscription(String email, PushSubscriptionRemoveRequest request) {
        pushSubscriptionRepository.deleteByEndpointAndUserId(request.endpoint(), findUserIdOrThrow(email));
    }

    @Override
    @Transactional
    public void removeAllSubscriptionsOfUser(Long userId) {
        pushSubscriptionRepository.deleteByUserId(userId);
    }

    private Long findUserIdOrThrow(String email) {
        return userRepository.findByEmail(email).orElseThrow(this::userNotFound).getId();
    }

    private ResponseStatusException userNotFound() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found.");
    }
}
