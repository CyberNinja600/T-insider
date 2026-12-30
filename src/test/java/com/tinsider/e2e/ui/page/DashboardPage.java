package com.tinsider.e2e.ui.page;

import static com.tinsider.e2e.ui.helper.WebRoute.DASHBOARD_URL;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.options.WaitForSelectorState;

import com.tinsider.e2e.ui.helper.TimeoutConstant;

import io.qameta.allure.Step;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public class DashboardPage extends BasePage {

    @Step("Open T-Insider")
    public DashboardPage open() {
        page.navigate(configuration.baseUrl() + DASHBOARD_URL.getValue());
        waitForAppReady();
        attachScreenshotOnReport("After opening T-Insider");

        return this;
    }

    /** The start-up loader covers the app until the theme, hosts and packages are loaded. */
    @Step("Wait for the app to finish loading")
    public void waitForAppReady() {
        page.locator("#boot-loader")
                .waitFor(
                        new Locator.WaitForOptions()
                                .setState(WaitForSelectorState.DETACHED)
                                .setTimeout(TimeoutConstant.LOAD_TIMEOUT_MS));
        dismissWhatsNew();
    }

    /** Opens by itself on the first launch of a version, and would cover everything under test. */
    private void dismissWhatsNew() {
        Locator dialog = page.locator(".whats-new");

        if (dialog.isVisible()) {
            dialog.locator(".title-btn-close").click();
            dialog.waitFor(new Locator.WaitForOptions().setState(WaitForSelectorState.DETACHED));
        }
    }

    @Step("Return to dashboard")
    public DashboardPage returnToDashboard() {
        page.getByTitle("Return to Dashboard").click();
        attachScreenshotOnReport("After returning to dashboard");

        return this;
    }

    public Locator getAppTitle() {
        return page.locator(".app-title");
    }

    /**
     * Hold-to-confirm buttons (e.g. "Delete Package") act only after being held for
     * {@link TimeoutConstant#HOLD_TO_CONFIRM_MS}; a normal click just shows a hint.
     */
    protected void pressAndHold(Locator target) {
        target.hover();
        page.mouse().down();
        page.waitForTimeout(TimeoutConstant.HOLD_TO_CONFIRM_MS);
        page.mouse().up();
    }
}
