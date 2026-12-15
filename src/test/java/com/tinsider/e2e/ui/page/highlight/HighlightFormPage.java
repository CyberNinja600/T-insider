package com.tinsider.e2e.ui.page.highlight;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

import com.tinsider.e2e.ui.page.BasePage;

import io.qameta.allure.Step;

/**
 * The "New Highlight Rule" / "Edit Highlight Rule" dialog.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class HighlightFormPage extends BasePage {

    private static final String NEW_MODAL_TITLE = "New Highlight Rule";
    private static final String EDIT_MODAL_TITLE = "Edit Highlight Rule";
    private static final String NAME_LABEL = "Rule Name (Optional)";
    private static final String PATTERN_LABEL = "Match Pattern / Word *";
    private static final String COLOR_LABEL = "Highlight Color";
    private static final String PACKAGE_LABEL = "Highlight Package";

    public Locator getNewHighlightModal() {
        return modalComponent.getModal(NEW_MODAL_TITLE);
    }

    public Locator getEditHighlightModal() {
        return modalComponent.getModal(EDIT_MODAL_TITLE);
    }

    private Locator getOpenModal() {
        return getEditHighlightModal().or(getNewHighlightModal());
    }

    @Step("Type rule name: {name}")
    public HighlightFormPage typeRuleName(String name) {
        Locator field = modalComponent.getInput(getOpenModal(), NAME_LABEL);

        field.clear();
        field.fill(name);

        return this;
    }

    public Locator getRuleNameField() {
        return modalComponent.getInput(getOpenModal(), NAME_LABEL);
    }

    @Step("Type match pattern: {pattern}")
    public HighlightFormPage typePattern(String pattern) {
        Locator field = modalComponent.getInput(getOpenModal(), PATTERN_LABEL);

        field.clear();
        field.fill(pattern);

        return this;
    }

    public Locator getPatternField() {
        return modalComponent.getInput(getOpenModal(), PATTERN_LABEL);
    }

    public Locator getPatternError() {
        return modalComponent.getFieldError(getOpenModal(), PATTERN_LABEL);
    }

    @Step("Type color: {colorHex}")
    public HighlightFormPage typeColor(String colorHex) {
        Locator field = getColorField();

        field.clear();
        field.fill(colorHex);

        return this;
    }

    public Locator getColorField() {
        return modalComponent.getFormGroup(getOpenModal(), COLOR_LABEL).locator("input[type=text]").last();
    }

    @Step("Select package: {packageName}")
    public HighlightFormPage selectPackage(String packageName) {
        searchableSelectComponent.select(
                modalComponent.getFormGroup(getOpenModal(), PACKAGE_LABEL), packageName);

        return this;
    }

    public Locator getSelectedPackage() {
        return searchableSelectComponent.getSelectedLabel(
                modalComponent.getFormGroup(getOpenModal(), PACKAGE_LABEL));
    }

    public Locator getCaseInsensitiveCheckbox() {
        return getOpenModal()
                .locator("label", new Locator.LocatorOptions().setHasText("Case-Insensitive"))
                .locator("input");
    }

    public Locator getRegexCheckbox() {
        return getOpenModal()
                .locator("label", new Locator.LocatorOptions().setHasText("Regular Expression"))
                .locator("input");
    }

    @Step("Cancel highlight")
    public void cancel() {
        buttonComponent.clickOnCancel(getOpenModal());
    }

    @Step("Save highlight")
    public void save() {
        buttonComponent.clickOnSave(getOpenModal());
    }
}
