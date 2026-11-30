package com.sara.backend.dtos.requests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PushSubscriptionRequest(
        @NotBlank @Size(max = 1024) String endpoint,
        @NotNull @Valid PushSubscriptionKeysRequest keys
) {

    @Override
    public String toString() {
        return "PushSubscriptionRequest[hidden]";
    }
}
