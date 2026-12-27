package com.tinsider.e2e.ui.page.snippet;

import com.microsoft.playwright.Locator;

import com.tinsider.e2e.ui.page.BasePage;

import io.qameta.allure.Step;

/**
 * The "New Snippet Package" dialog.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class PackageFormPage extends BasePage {

    private static final String MODAL_TITLE = "New Snippet Package";

    public Locator getModal() {
        return modalComponent.getModal(MODAL_TITLE);
    }

    @Step("Type package name: {packageName}")
    public PackageFormPage typePackageName(String packageName) {
        Locator field = modalComponent.getInput(getModal(), "Package Name *");

        field.clear();
        field.fill(packageName);

        return this;
    }

    public Locator getPackageNameError() {
        return modalComponent.getFieldError(getModal(), "Package Name *");
    }

    @Step("Cancel package")
    public void cancel() {
        buttonComponent.clickOnCancel(getModal());
    }

    @Step("Save package")
    public void save() {
        buttonComponent.clickOnSave(getModal());
    }
}
