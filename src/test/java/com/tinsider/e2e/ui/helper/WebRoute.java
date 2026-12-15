package com.tinsider.e2e.ui.helper;

import lombok.Getter;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public enum WebRoute {

    DASHBOARD_URL("/");

    @Getter
    private final String value;

    WebRoute(String value) {
        this.value = value;
    }
}
