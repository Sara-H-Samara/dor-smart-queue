package com.sara.backend.dtos.requests;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PushSubscriptionKeysRequest(
        @NotBlank @Size(max = 100) String p256dh,
        @NotBlank @Size(max = 50) String auth
) {

    @Override
    public String toString() {
        return "PushSubscriptionKeysRequest[hidden]";
    }
}
