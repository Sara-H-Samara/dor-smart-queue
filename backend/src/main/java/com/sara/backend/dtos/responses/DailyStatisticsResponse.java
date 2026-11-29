package com.sara.backend.dtos.responses;

import java.time.LocalDate;

public record DailyStatisticsResponse(
        LocalDate date, long servedCount, long noShowCount, long cancelledCount, Long averageWaitSeconds) {
}
