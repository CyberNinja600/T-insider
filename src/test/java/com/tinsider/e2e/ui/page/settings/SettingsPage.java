package com.tinsider.e2e.ui.page.settings;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

import com.tinsider.e2e.ui.page.BasePage;

import io.qameta.allure.Step;

/**
 * The "Settings" dialog, opened from the gear button in the top toolbar.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class SettingsPage extends BasePage {

    private static final String MODAL_TITLE = "Settings";

    public Locator getModal() {
        return modalComponent.getModal(MODAL_TITLE);
    }

    @Step("Open settings")
    public void open() {
        page.getByTitle("Settings", new Page.GetByTitleOptions().setExact(true)).click();
        attachScreenshotOnReport("After opening settings");
    }

    private Locator getCheckbox(String label) {
        return getModal()
                .locator("label", new Locator.LocatorOptions().setHasText(label))
                .locator("xpath=following-sibling::label//input");
    }

    public Locator getGradientCheckbox() {
        return getCheckbox("Theme Gradient:");
    }

    public Locator getAutoEnterCheckbox() {
        return getCheckbox("Auto-enter snippet:");
    }

    public Locator getThemeSelect() {
        return getModal().locator(".combo-box");
    }

    public Locator getSelectedTheme() {
        return searchableSelectComponent.getSelectedLabel(getModal());
    }

    @Step("Select theme: {theme}")
    public void selectTheme(String theme) {
        searchableSelectComponent.select(getModal(), theme);
    }

    @Step("Close settings")
    public void close() {
        buttonComponent.clickOnClose(getModal());
    }
}
