package com.tinsider.e2e.ui.component;

import static com.tinsider.e2e.ui.helper.PatternHelper.buttonLabel;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;

import io.qameta.allure.Step;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public class ButtonComponent extends BaseComponent {

    public ButtonComponent(Page page) {
        super(page);
    }

    @Step("Click on 'Add' button")
    public void clickOnAdd() {
        page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName(buttonLabel("Add")))
                .click();
        attachScreenshotOnReport("After clicking on 'Add' button");
    }

    @Step("Click on 'Add Highlight' button")
    public void clickOnAddHighlight() {
        page.getByRole(
                        AriaRole.BUTTON,
                        new Page.GetByRoleOptions().setName(buttonLabel("Add Highlight")))
                .click();
        attachScreenshotOnReport("After clicking on 'Add Highlight' button");
    }

    @Step("Click on 'Add Package' button")
    public void clickOnAddPackage() {
        page.getByRole(
                        AriaRole.BUTTON,
                        new Page.GetByRoleOptions().setName(buttonLabel("Add Package")))
                .click();
        attachScreenshotOnReport("After clicking on 'Add Package' button");
    }

    @Step("Click on 'Add Snippet' button")
    public void clickOnAddSnippet() {
        page.getByRole(
                        AriaRole.BUTTON,
                        new Page.GetByRoleOptions().setName(buttonLabel("Add Snippet")))
                .click();
        attachScreenshotOnReport("After clicking on 'Add Snippet' button");
    }

    @Step("Click on 'Save' button")
    public void clickOnSave(Locator container) {
        container
                .getByRole(AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(buttonLabel("Save")))
                .click();
        attachScreenshotOnReport("After clicking on 'Save' button");
    }

    @Step("Click on 'Cancel' button")
    public void clickOnCancel(Locator container) {
        container
                .getByRole(
                        AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(buttonLabel("Cancel")))
                .click();
        attachScreenshotOnReport("After clicking on 'Cancel' button");
    }

    @Step("Click on 'Close' button")
    public void clickOnClose(Locator container) {
        container
                .getByRole(
                        AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(buttonLabel("Close")))
                .click();
        attachScreenshotOnReport("After clicking on 'Close' button");
    }

    @Step("Click on 'Delete' button")
    public void clickOnDelete(Locator container) {
        container
                .getByRole(
                        AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(buttonLabel("Delete")))
                .click();
        attachScreenshotOnReport("After clicking on 'Delete' button");
    }

    @Step("Click on 'Connect' button")
    public void clickOnConnect(Locator container) {
        container
                .getByRole(
                        AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(buttonLabel("Connect")))
                .click();
        attachScreenshotOnReport("After clicking on 'Connect' button");
    }
}
