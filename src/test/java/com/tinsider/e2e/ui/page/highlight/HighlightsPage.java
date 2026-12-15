package com.tinsider.e2e.ui.page.highlight;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Step;

/**
 * The "Highlighter" dashboard tab: highlight packages and the highlight rules inside them.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class HighlightsPage extends DashboardPage {

    private static final String SEARCH_PLACEHOLDER =
            "Search highlights by word or packages by name...";
    private static final String DELETE_HIGHLIGHT_MODAL_TITLE = "Delete Highlight";
    private static final String DELETE_PACKAGE_MODAL_TITLE = "Delete Package";

    public Locator getPackageSection(String packageName) {
        return page.locator(".dashboard-package-section")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                "span[title]",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(packageName)))));
    }

    public Locator getHighlightCard(String packageName, String highlightName) {
        return getPackageSection(packageName)
                .locator(".highlight-card")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".host-name",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(highlightName)))));
    }

    public Locator getAllHighlightCards() {
        return page.locator(".highlight-card");
    }

    @Step("Search highlights: {text}")
    public HighlightsPage search(String text) {
        page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(text);
        attachScreenshotOnReport("After searching highlights");

        return this;
    }

    @Step("Click on '{item}' from highlight context menu: {highlightName}")
    public void clickOnContextMenuItem(String packageName, String highlightName, String item) {
        contextMenuComponent.openOn(getHighlightCard(packageName, highlightName));
        contextMenuComponent.clickOnItem(item);
    }

    @Step("Click on 'Delete Package' button of package: {packageName}")
    public void clickOnDeletePackage(String packageName) {
        getPackageSection(packageName).getByTitle("Delete Package").click();
    }

    public Locator getDeleteHighlightModal() {
        return modalComponent.getModal(DELETE_HIGHLIGHT_MODAL_TITLE);
    }

    public Locator getDeletePackageModal() {
        return modalComponent.getModal(DELETE_PACKAGE_MODAL_TITLE);
    }

    @Step("Confirm highlight deletion")
    public void confirmDeleteHighlight() {
        buttonComponent.clickOnDelete(getDeleteHighlightModal());
    }

    @Step("Confirm package deletion")
    public void confirmDeletePackage() {
        buttonComponent.clickOnDelete(getDeletePackageModal());
    }
}
