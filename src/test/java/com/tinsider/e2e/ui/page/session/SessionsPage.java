package com.tinsider.e2e.ui.page.session;

import static com.tinsider.e2e.ui.helper.PatternHelper.buttonLabel;
import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;

import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Step;

/**
 * The "Sessions" dashboard tab: one card per open terminal tab with its connection status.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class SessionsPage extends DashboardPage {

    public Locator getSessionCards() {
        return page.locator(".session-cell");
    }

    public Locator getSessionCard(String title) {
        return getSessionCards()
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".snippet-title",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(title)))));
    }

    public Locator getSessionStatus(String title) {
        return getSessionCard(title).locator(".snippet-preview");
    }

    public Locator getNoSessionsMessage() {
        return page.getByText("No sessions yet.");
    }

    @Step("Click on 'Open' button of session: {title}")
    public void clickOnOpen(String title) {
        getSessionCard(title)
                .getByRole(AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(buttonLabel("Open")))
                .click();
    }

    @Step("Click on 'Disconnect' button of session: {title}")
    public void clickOnDisconnect(String title) {
        getSessionCard(title)
                .getByRole(
                        AriaRole.BUTTON,
                        new Locator.GetByRoleOptions().setName(buttonLabel("Disconnect")))
                .click();
    }
}
