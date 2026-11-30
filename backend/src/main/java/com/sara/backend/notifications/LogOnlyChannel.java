package com.sara.backend.notifications;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class LogOnlyChannel implements NotificationChannel {

    private static final Logger LOGGER = LoggerFactory.getLogger(LogOnlyChannel.class);

    @Override
    public void notifyTurnNear(TurnBecameNearEvent event) {
        LOGGER.info("Web Push is off; turn-near alert for ticket {} not sent.", event.ticketId());
    }
}
