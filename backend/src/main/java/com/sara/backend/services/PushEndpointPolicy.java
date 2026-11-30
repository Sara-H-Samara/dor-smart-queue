package com.sara.backend.services;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@Component
public class PushEndpointPolicy {

    static final List<String> ALLOWED_PUSH_HOSTS = List.of(
            "fcm.googleapis.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com",
            "*.notify.windows.com");

    static final String NOT_SUPPORTED_MESSAGE = "This push service is not supported.";

    private static final int LONGEST_ENDPOINT = 1024;
    private static final String HTTPS_SCHEME = "https";
    private static final int HTTPS_PORT = 443;
    private static final int NO_PORT = -1;
    private static final String ONE_LABEL_WILDCARD = "*";
    private static final Pattern ONE_HOST_LABEL = Pattern.compile("[a-z0-9-]+");

    public void rejectUnlessAllowed(String endpoint) {
        if (!isAllowed(endpoint)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, NOT_SUPPORTED_MESSAGE);
        }
    }

    private boolean isAllowed(String endpoint) {
        if (endpoint == null || endpoint.length() > LONGEST_ENDPOINT) {
            return false;
        }
        URI endpointUri;
        try {
            endpointUri = new URI(endpoint);
        } catch (URISyntaxException notAUri) {
            return false;
        }
        return HTTPS_SCHEME.equalsIgnoreCase(endpointUri.getScheme())
                && endpointUri.getRawUserInfo() == null
                && (endpointUri.getPort() == NO_PORT || endpointUri.getPort() == HTTPS_PORT)
                && endpointUri.getHost() != null
                && isAllowedHost(endpointUri.getHost().toLowerCase(Locale.ROOT));
    }

    private boolean isAllowedHost(String host) {
        return ALLOWED_PUSH_HOSTS.stream().anyMatch(allowedHost -> matchesAllowedHost(allowedHost, host));
    }

    private boolean matchesAllowedHost(String allowedHost, String host) {
        if (!allowedHost.startsWith(ONE_LABEL_WILDCARD)) {
            return allowedHost.equals(host);
        }
        String parentDomainWithDot = allowedHost.substring(ONE_LABEL_WILDCARD.length());
        if (!host.endsWith(parentDomainWithDot)) {
            return false;
        }
        String firstLabel = host.substring(0, host.length() - parentDomainWithDot.length());
        return ONE_HOST_LABEL.matcher(firstLabel).matches();
    }
}
