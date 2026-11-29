package com.sara.backend.services;

import java.time.LocalDateTime;

public interface AutoNoShowService {

    int markExpiredCalledTicketsNoShow(LocalDateTime now);
}
