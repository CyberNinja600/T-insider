package com.tinsider.e2e.ui.factory;

import static com.tinsider.e2e.config.ConfigurationManager.getConfigurationProps;

import com.microsoft.playwright.Browser;
import com.microsoft.playwright.BrowserType;
import com.microsoft.playwright.BrowserType.LaunchOptions;
import com.microsoft.playwright.Playwright;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public enum BrowserFactory {

    CHROMIUM,
    FIREFOX,
    WEBKIT;

    public Browser getBrowserInstance(Playwright playwright) {
        BrowserType browserType =
                switch (this) {
                    case CHROMIUM -> playwright.chromium();
                    case FIREFOX -> playwright.firefox();
                    case WEBKIT -> playwright.webkit();
                };

        return browserType.launch(options());
    }

    private LaunchOptions options() {
        return new BrowserType.LaunchOptions()
                .setHeadless(getConfigurationProps().pwHeadless())
                .setSlowMo(getConfigurationProps().pwSlowMotion());
    }
}
