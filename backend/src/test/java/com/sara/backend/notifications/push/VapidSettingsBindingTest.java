package com.sara.backend.notifications.push;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

@DisplayName("VAPID settings from environment variables")
class VapidSettingsBindingTest {

    private static final String VAPID_PREFIX = "dor.push.vapid";

    @Test
    void bind_fromDorPushVapidEnvironmentVariables_fillsAllThreeSettings() {
        Map<String, Object> environmentVariables = Map.of(
                "DOR_PUSH_VAPID_PUBLIC_KEY", "test-public-key",
                "DOR_PUSH_VAPID_PRIVATE_KEY", "test-private-key",
                "DOR_PUSH_VAPID_SUBJECT", "mailto:test@example.com");

        VapidSettings settings = binderFor(environmentVariables)
                .bind(VAPID_PREFIX, VapidSettings.class)
                .get();

        assertEquals("test-public-key", settings.publicKey());
        assertEquals("test-private-key", settings.privateKey());
        assertEquals("mailto:test@example.com", settings.subject());
    }

    @Test
    void bind_withoutEnvironmentVariables_bindsNothing() {
        assertFalse(binderFor(Map.of()).bind(VAPID_PREFIX, VapidSettings.class).isBound());
    }

    private Binder binderFor(Map<String, Object> environmentVariables) {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().replace(
                StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                new SystemEnvironmentPropertySource(
                        StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME, environmentVariables));
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_PROPERTIES_PROPERTY_SOURCE_NAME);
        ConfigurationPropertySources.attach(environment);
        return Binder.get(environment);
    }
}
