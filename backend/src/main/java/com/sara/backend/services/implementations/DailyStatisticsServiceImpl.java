package com.sara.backend.services.implementations;

import com.sara.backend.dtos.responses.DailyStatisticsResponse;
import com.sara.backend.entities.TicketStatus;
import com.sara.backend.repositories.StatusCountRow;
import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.services.DailyStatisticsService;
import com.sara.backend.services.StatisticsDateResolver;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class DailyStatisticsServiceImpl implements DailyStatisticsService {

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private StatisticsDateResolver statisticsDateResolver;

    @Override
    public DailyStatisticsResponse getDailyStatistics(String requestedDate) {
        LocalDate date = statisticsDateResolver.resolveRequestedDate(requestedDate);
        List<StatusCountRow> statusCounts = ticketRepository.countTicketsByStatusOfDay(date);
        Double averageWaitSeconds = ticketRepository.findAverageWaitSecondsOfDay(date);
        return new DailyStatisticsResponse(
                date,
                countOfStatus(statusCounts, TicketStatus.DONE),
                countOfStatus(statusCounts, TicketStatus.NO_SHOW),
                countOfStatus(statusCounts, TicketStatus.CANCELLED),
                averageWaitSeconds == null ? null : Math.round(averageWaitSeconds));
    }

    private long countOfStatus(List<StatusCountRow> statusCounts, TicketStatus status) {
        return statusCounts.stream()
                .filter(row -> row.status() == status)
                .mapToLong(StatusCountRow::ticketCount)
                .sum();
    }
}
