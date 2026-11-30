package com.sara.backend.streams;

public record QueueChangedEvent(QueueChangeKind kind, Long serviceId) {
}
