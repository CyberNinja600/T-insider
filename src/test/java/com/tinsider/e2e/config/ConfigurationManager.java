package com.tinsider.e2e.config;

import com.microsoft.playwright.Browser;
import com.microsoft.playwright.Playwright;

import com.tinsider.e2e.ui.factory.BrowserFactory;

import org.aeonbits.owner.ConfigCache;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public final class ConfigurationManager {

    private ConfigurationManager() {}

    public static ConfigurationProps getConfigurationProps() {
        return ConfigCache.getOrCreate(ConfigurationProps.class);
    }

    public static Browser getBrowser(Playwright playwright) {
        return BrowserFactory.valueOf(getConfigurationProps().pwBrowser().toUpperCase())
                .getBrowserInstance(playwright);
    }
}
