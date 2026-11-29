package com.sara.backend.services;

import com.sara.backend.dtos.responses.DailyStatisticsResponse;

public interface DailyStatisticsService {

    DailyStatisticsResponse getDailyStatistics(String requestedDate);
}
