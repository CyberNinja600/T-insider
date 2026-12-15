package com.tinsider.e2e.ui.page.terminal;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.WaitForSelectorState;

import com.tinsider.e2e.ui.helper.TimeoutConstant;
import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Step;

/**
 * Terminal mode: tab bar, terminal area and the snippet sidebar.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class TerminalWorkspacePage extends DashboardPage {

    public Locator getTab(String title) {
        return page.locator("span[title]", new Page.LocatorOptions().setHasText(exactText(title)))
                .filter(new Locator.FilterOptions().setVisible(true))
                .first();
    }

    public Locator getConnectingIndicator() {
        return page.locator(".terminal-loading");
    }

    public Locator getTerminalErrors() {
        return page.locator(".xterm-rows")
                .filter(new Locator.FilterOptions().setHasText("[Error]"));
    }

    public Locator getTerminalDisconnectedNotice() {
        return page.locator(".xterm-rows")
                .filter(new Locator.FilterOptions().setHasText("[Session Disconnected]"));
    }

    @Step("Wait for the terminal to finish connecting")
    public void waitForConnected() {
        getConnectingIndicator()
                .first()
                .waitFor(
                        new Locator.WaitForOptions()
                                .setState(WaitForSelectorState.DETACHED)
                                .setTimeout(TimeoutConstant.CONNECT_TIMEOUT_MS));
        attachScreenshotOnReport("After the terminal finished connecting");
    }

    public Locator getSidebar() {
        return page.locator(".sidebar");
    }

    public Locator getSidebarPackage(String packageName) {
        return getSidebar()
                .locator("span[title]", new Locator.LocatorOptions().setHasText(exactText(packageName)));
    }

    public Locator getSidebarSnippet(String snippetName) {
        return getSidebar()
                .locator(".snippet-title", new Locator.LocatorOptions().setHasText(exactText(snippetName)));
    }

    @Step("Close terminal tab: {title}")
    public void closeTab(String title) {
        getTab(title).locator("xpath=../following-sibling::button").click();
    }
}
