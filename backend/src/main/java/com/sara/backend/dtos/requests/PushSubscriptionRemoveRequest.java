package com.sara.backend.dtos.requests;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PushSubscriptionRemoveRequest(
        @NotBlank @Size(max = 1024) String endpoint
) {

    @Override
    public String toString() {
        return "PushSubscriptionRemoveRequest[hidden]";
    }
}
