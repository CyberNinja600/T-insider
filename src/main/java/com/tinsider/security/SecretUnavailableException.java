package com.tinsider.security;

/** A stored secret exists but cannot be decrypted on this computer (key lost, changed or corrupted). */
public class SecretUnavailableException extends Exception {
    public SecretUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
