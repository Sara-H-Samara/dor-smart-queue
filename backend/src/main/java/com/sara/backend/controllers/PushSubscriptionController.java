package com.sara.backend.controllers;

import com.sara.backend.dtos.requests.PushSubscriptionRemoveRequest;
import com.sara.backend.dtos.requests.PushSubscriptionRequest;
import com.sara.backend.services.PushSubscriptionService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/push/subscriptions")
public class PushSubscriptionController {

    @Autowired
    private PushSubscriptionService pushSubscriptionService;

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void subscribe(Authentication authentication, @Valid @RequestBody PushSubscriptionRequest request) {
        pushSubscriptionService.saveSubscription(authentication.getName(), request);
    }

    @PostMapping("/remove")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(
            Authentication authentication, @Valid @RequestBody PushSubscriptionRemoveRequest request) {
        pushSubscriptionService.removeSubscription(authentication.getName(), request);
    }
}
