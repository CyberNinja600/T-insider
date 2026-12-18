package com.tinsider.e2e.ui.page.terminal;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.WaitForSelectorState;

import com.tinsider.e2e.ui.helper.TimeoutConstant;
import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Step;

import java.util.regex.Pattern;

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

    /** Any failure message the app prints in the terminal (the messages are plain sentences). */
    public Locator getTerminalErrors() {
        return page.locator(".xterm-rows")
                .filter(
                        new Locator.FilterOptions()
                                .setHasText(
                                        Pattern.compile(
                                                "Authentication failed|Could not|can't be read|WebSocket connection error")));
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

    public Locator getTerminalOutput() {
        return page.locator(".xterm-rows").first();
    }

    @Step("Type in the terminal: {text}")
    public void typeInTerminal(String text) {
        page.locator(".xterm").first().click();
        page.keyboard().type(text);
    }

    @Step("Press Enter in the terminal")
    public void pressEnterInTerminal() {
        page.locator(".xterm").first().click();
        page.keyboard().press("Enter");
    }

    /** Terminal cells painted by a highlight rule: the highlighter gives them an inline background. */
    public Locator getHighlightedText(String colorHex) {
        int rgb = Integer.parseInt(colorHex.replace("#", ""), 16);
        String color = "rgb(" + (rgb >> 16 & 255) + ", " + (rgb >> 8 & 255) + ", " + (rgb & 255) + ")";

        return page.locator(".xterm-rows span[style*='background-color: " + color + "']");
    }

    // ---- sidebar ----

    @Step("Open sidebar tab: {tab}")
    public void openSidebarTab(String tab) {
        getSidebar()
                .locator(".sidebar-tab-button", new Locator.LocatorOptions().setHasText(exactText(tab)))
                .click();
    }

    public Locator getSidebarSearch() {
        return getSidebar().locator("input[type=text]");
    }

    public Locator getSidebarSnippetCard(String snippetName) {
        return getSidebar()
                .locator(".snippet-card")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".snippet-title",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(snippetName)))));
    }

    @Step("Click on 'Send & Execute (Run)' of snippet: {snippetName}")
    public void runSnippet(String snippetName) {
        getSidebarSnippetCard(snippetName).hover();
        getSidebarSnippetCard(snippetName).getByTitle("Send & Execute (Run)").click();
    }

    @Step("Click on 'Paste without enter' of snippet: {snippetName}")
    public void pasteSnippet(String snippetName) {
        getSidebarSnippetCard(snippetName).hover();
        getSidebarSnippetCard(snippetName).getByTitle("Paste without enter").click();
    }

    public Locator getHighlightGroup(String groupTitle) {
        return getSidebar()
                .locator(".package-titled-pane")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".package-title-label",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(groupTitle)))));
    }

    @Step("Expand highlight group: {groupTitle}")
    public void expandHighlightGroup(String groupTitle) {
        if (!getHighlightGroup(groupTitle).getAttribute("class").contains("expanded")) {
            getHighlightGroup(groupTitle).locator(".pkg-title").click();
        }
    }

    @Step("Click on the eye icon of highlight group: {groupTitle}")
    public void toggleHighlightGroup(String groupTitle) {
        getHighlightGroup(groupTitle).locator(".package-eye-icon").click();
    }

    public Locator getHighlightCard(String groupTitle, String highlightName) {
        return getHighlightGroup(groupTitle)
                .locator(".highlight-sidebar-card")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".hl-name",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(highlightName)))));
    }

    @Step("Toggle highlight: {highlightName}")
    public void toggleHighlight(String groupTitle, String highlightName) {
        getHighlightCard(groupTitle, highlightName).click();
    }

    @Step("Toggle case sensitivity of highlight: {highlightName}")
    public void toggleHighlightCase(String groupTitle, String highlightName) {
        getHighlightCard(groupTitle, highlightName).locator(".hl-case-btn").click();
    }

    // ---- toolbar ----

    public Locator getToolbarButton(String title) {
        return page.getByTitle(title, new Page.GetByTitleOptions().setExact(true));
    }

    public Locator getZoomLevel() {
        return page.locator(".tb-zoom-reset");
    }

    @Step("Close terminal tab: {title}")
    public void closeTab(String title) {
        getTab(title).locator("xpath=../following-sibling::button").click();
    }
}
