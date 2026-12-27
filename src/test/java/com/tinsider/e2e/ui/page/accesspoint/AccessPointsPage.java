package com.tinsider.e2e.ui.page.accesspoint;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Step;

/**
 * The "Access Points" dashboard tab: local terminals and remote connections.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class AccessPointsPage extends DashboardPage {

    private static final String SEARCH_PLACEHOLDER =
            "Search local terminals or hosts by name, IP, or username...";

    private static final String DELETE_HOST_MODAL_TITLE = "Delete Host";

    private Locator getRemoteConnectionsSection() {
        return page.locator(".dashboard-package-section")
                .filter(new Locator.FilterOptions().setHasText("Remote Connections"));
    }

    public Locator getConnectionCards() {
        return getRemoteConnectionsSection().locator(".snippet-card");
    }

    public Locator getConnectionCard(String hostName) {
        return getConnectionCards()
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".snippet-title",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(hostName)))));
    }

    private Locator getLocalTerminalsSection() {
        return page.locator(".dashboard-package-section")
                .filter(new Locator.FilterOptions().setHasText("Local Terminals"));
    }

    public Locator getLocalShellCard(String shellName) {
        return getLocalTerminalsSection()
                .locator(".snippet-card")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".snippet-title",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(shellName)))));
    }

    @Step("Click on 'Connect' button of local terminal: {shellName}")
    public void clickOnConnectLocalShell(String shellName) {
        buttonComponent.clickOnConnect(getLocalShellCard(shellName));
    }

    public Locator getConnectionPreview(String hostName) {
        return getConnectionCard(hostName).locator(".snippet-preview");
    }

    public Locator getNoMatchingHostsMessage() {
        return getRemoteConnectionsSection().getByText("No matching hosts found.");
    }

    @Step("Search access points: {text}")
    public AccessPointsPage search(String text) {
        page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(text);
        attachScreenshotOnReport("After searching access points");

        return this;
    }

    @Step("Clear access point search")
    public AccessPointsPage clearSearch() {
        page.getByPlaceholder(SEARCH_PLACEHOLDER).clear();

        return this;
    }

    @Step("Open context menu of connection: {hostName}")
    public AccessPointsPage openContextMenuOf(String hostName) {
        contextMenuComponent.openOn(getConnectionCard(hostName));

        return this;
    }

    @Step("Click on 'Edit' from connection context menu: {hostName}")
    public void clickOnEdit(String hostName) {
        openContextMenuOf(hostName);
        contextMenuComponent.clickOnItem("Edit");
    }

    @Step("Click on 'Delete' from connection context menu: {hostName}")
    public void clickOnDelete(String hostName) {
        openContextMenuOf(hostName);
        contextMenuComponent.clickOnItem("Delete");
    }

    @Step("Click on 'Connect' of connection: {hostName}")
    public void clickOnConnect(String hostName) {
        buttonComponent.clickOnConnect(getConnectionCard(hostName));
    }

    public Locator getDeleteHostModal() {
        return modalComponent.getModal(DELETE_HOST_MODAL_TITLE);
    }

    @Step("Confirm host deletion")
    public void confirmDelete() {
        buttonComponent.clickOnDelete(getDeleteHostModal());
    }
}
