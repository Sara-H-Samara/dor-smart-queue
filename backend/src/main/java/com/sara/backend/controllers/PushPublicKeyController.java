package com.sara.backend.controllers;

import com.sara.backend.dtos.responses.PushPublicKeyResponse;
import com.sara.backend.notifications.push.VapidKeyLoader;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/push")
public class PushPublicKeyController {

    static final String PUSH_NOT_AVAILABLE_MESSAGE = "Push notifications are not available.";

    private final VapidKeyLoader vapidKeyLoader;

    public PushPublicKeyController(VapidKeyLoader vapidKeyLoader) {
        this.vapidKeyLoader = vapidKeyLoader;
    }

    @GetMapping("/public-key")
    public PushPublicKeyResponse getPublicKey() {
        return vapidKeyLoader.credentials()
                .map(vapidCredentials -> new PushPublicKeyResponse(vapidCredentials.publicKey()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, PUSH_NOT_AVAILABLE_MESSAGE));
    }
}
