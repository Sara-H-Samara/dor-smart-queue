package com.sara.backend.notifications.push;

import com.zerodeplibs.webpush.VAPIDKeyPair;

public record VapidCredentials(VAPIDKeyPair keyPair, String subject, String publicKey) {

    @Override
    public String toString() {
        return "VapidCredentials[hidden]";
    }
}
