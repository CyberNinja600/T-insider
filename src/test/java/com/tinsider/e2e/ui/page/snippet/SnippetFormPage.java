package com.tinsider.e2e.ui.page.snippet;

import com.microsoft.playwright.Locator;

import com.tinsider.e2e.ui.page.BasePage;

import io.qameta.allure.Step;

/**
 * The "New Command Snippet" dialog.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class SnippetFormPage extends BasePage {

    private static final String MODAL_TITLE = "New Command Snippet";

    public Locator getModal() {
        return modalComponent.getModal(MODAL_TITLE);
    }

    @Step("Type snippet name: {snippetName}")
    public SnippetFormPage typeSnippetName(String snippetName) {
        Locator field = modalComponent.getInput(getModal(), "Snippet Name *");

        field.clear();
        field.fill(snippetName);

        return this;
    }

    @Step("Select package: {packageName}")
    public SnippetFormPage selectPackage(String packageName) {
        searchableSelectComponent.select(
                modalComponent.getFormGroup(getModal(), "Package / Group"), packageName);

        return this;
    }

    public Locator getSelectedPackage() {
        return searchableSelectComponent.getSelectedLabel(
                modalComponent.getFormGroup(getModal(), "Package / Group"));
    }

    @Step("Type snippet command: {command}")
    public SnippetFormPage typeSnippetCommand(String command) {
        Locator field = modalComponent.getTextArea(getModal(), "Command Script *");

        field.clear();
        field.fill(command);

        return this;
    }

    public Locator getSnippetNameError() {
        return modalComponent.getFieldError(getModal(), "Snippet Name *");
    }

    public Locator getSnippetCommandError() {
        return modalComponent.getFieldError(getModal(), "Command Script *");
    }

    @Step("Cancel snippet")
    public void cancel() {
        buttonComponent.clickOnCancel(getModal());
    }

    @Step("Save snippet")
    public void save() {
        buttonComponent.clickOnSave(getModal());
    }
}
