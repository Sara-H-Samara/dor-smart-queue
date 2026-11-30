package com.sara.backend.notifications.push;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "dor.push.vapid")
public record VapidSettings(String publicKey, String privateKey, String subject) {

    @Override
    public String toString() {
        return "VapidSettings[hidden]";
    }
}
