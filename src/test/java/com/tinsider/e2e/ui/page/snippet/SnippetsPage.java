package com.tinsider.e2e.ui.page.snippet;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Step;

/**
 * The "Snippets" dashboard tab: snippet packages and the snippets inside them.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class SnippetsPage extends DashboardPage {

    private static final String DELETE_SNIPPET_MODAL_TITLE = "Delete Snippet";

    public Locator getSnippetCards() {
        return page.locator(".snippet-card");
    }

    public Locator getPackageSections() {
        return page.locator(".dashboard-package-section").filter(new Locator.FilterOptions().setHas(page.locator("span[title]")));
    }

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

    public Locator getSnippetCard(String packageName, String snippetName) {
        return getPackageSection(packageName)
                .locator(".snippet-card")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".snippet-title",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(snippetName)))));
    }

    public Locator getDeletePackageButton(String packageName) {
        return getPackageSection(packageName).getByTitle("Delete Package");
    }

    /** A plain click on the hold-to-confirm button: must NOT delete, only shows the "Hold to delete" hint. */
    @Step("Click on 'Delete Package' button of package: {packageName}")
    public void clickOnDeletePackage(String packageName) {
        getDeletePackageButton(packageName).click();
    }

    @Step("Press and hold 'Delete Package' button of package: {packageName}")
    public void holdToDeletePackage(String packageName) {
        pressAndHold(getDeletePackageButton(packageName));
    }

    public Locator getDeletePackageHint(String packageName) {
        return getPackageSection(packageName).locator(".hold-confirm-hint");
    }

    @Step("Click on 'Delete' from snippet context menu: {snippetName}")
    public void clickOnDeleteSnippet(String packageName, String snippetName) {
        contextMenuComponent.openOn(getSnippetCard(packageName, snippetName));
        contextMenuComponent.clickOnItem("Delete");
    }

    public Locator getDeleteSnippetModal() {
        return modalComponent.getModal(DELETE_SNIPPET_MODAL_TITLE);
    }

    @Step("Confirm snippet deletion")
    public void confirmDeleteSnippet() {
        buttonComponent.clickOnDelete(getDeleteSnippetModal());
    }
}
