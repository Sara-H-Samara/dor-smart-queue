package com.sara.backend.support;

import com.sara.backend.repositories.PushSubscriptionRepository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;

import static com.sara.backend.support.TicketTestHelper.VALID_AUTH_SECRET;
import static com.sara.backend.support.TicketTestHelper.VALID_P256DH_KEY;
import static com.sara.backend.support.TicketTestHelper.fcmEndpoint;

public final class PushSubscriptionTestData {

    private PushSubscriptionTestData() {
    }

    public static void saveSubscriptionFor(
            PlatformTransactionManager transactionManager,
            PushSubscriptionRepository pushSubscriptionRepository,
            Long studentId) {
        new TransactionTemplate(transactionManager).executeWithoutResult(transactionStatus ->
                pushSubscriptionRepository.saveOrMoveSubscription(
                        studentId,
                        fcmEndpoint("test-device-of-student-" + studentId),
                        VALID_P256DH_KEY,
                        VALID_AUTH_SECRET,
                        LocalDateTime.now()));
    }
}
