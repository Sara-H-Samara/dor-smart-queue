package com.sara.backend.controllers;

import com.sara.backend.dtos.responses.DailyStatisticsResponse;
import com.sara.backend.services.DailyStatisticsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/statistics")
public class DailyStatisticsController {

    @Autowired
    private DailyStatisticsService dailyStatisticsService;

    @GetMapping("/daily")
    public DailyStatisticsResponse getDailyStatistics(@RequestParam(required = false) String date) {
        return dailyStatisticsService.getDailyStatistics(date);
    }
}
