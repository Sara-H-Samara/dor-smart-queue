package com.sara.backend.services.implementations;

import com.sara.backend.repositories.TicketRepository;
import com.sara.backend.services.AutoNoShowPolicy;
import com.sara.backend.services.AutoNoShowService;
import com.sara.backend.services.StaffDeskService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class AutoNoShowServiceImpl implements AutoNoShowService {

    private static final Logger LOGGER = LoggerFactory.getLogger(AutoNoShowServiceImpl.class);

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private StaffDeskService staffDeskService;

    @Autowired
    private AutoNoShowPolicy autoNoShowPolicy;

    @Override
    public int markExpiredCalledTicketsNoShow(LocalDateTime now) {
        List<Long> expiredTicketIds =
                ticketRepository.findIdsOfCalledTicketsCalledBefore(autoNoShowPolicy.callTimeCutoff(now));
        int markedTicketCount = 0;
        for (Long ticketId : expiredTicketIds) {
            if (markNoShowAndKeepGoing(ticketId)) {
                markedTicketCount++;
            }
        }
        return markedTicketCount;
    }

    private boolean markNoShowAndKeepGoing(Long ticketId) {
        try {
            return staffDeskService.markTicketNoShowIfStillCalled(ticketId);
        } catch (RuntimeException markFailure) {
            LOGGER.warn("Marking ticket {} as no-show automatically failed.", ticketId, markFailure);
            return false;
        }
    }
}
