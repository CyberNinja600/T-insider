package com.tinsider.e2e.ui.helper;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public final class TimeoutConstant {

    public static final double SHORT_TIMEOUT_MS = 1000;
    public static final double MEDIUM_TIMEOUT_MS = 2000;
    public static final double EXTENDED_TIMEOUT_MS = 10000;
    public static final double LOAD_TIMEOUT_MS = 15000;
    public static final double CONNECT_TIMEOUT_MS = 30000;
    /** Hold duration for hold-to-confirm buttons: the app needs 1200 ms, plus a safety margin. */
    public static final double HOLD_TO_CONFIRM_MS = 1600;

    private TimeoutConstant() {}
}
