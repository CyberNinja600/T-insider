package com.tinsider.e2e.ui.page.accesspoint;

import com.microsoft.playwright.Locator;

import com.tinsider.e2e.ui.page.BasePage;

import io.qameta.allure.Step;

/**
 * The "New SSH Host Profile" / "Edit Host Profile" dialog.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class HostFormPage extends BasePage {

    private static final String NEW_MODAL_TITLE = "New SSH Host Profile";
    private static final String EDIT_MODAL_TITLE = "Edit Host Profile";

    public Locator getNewHostModal() {
        return modalComponent.getModal(NEW_MODAL_TITLE);
    }

    public Locator getEditHostModal() {
        return modalComponent.getModal(EDIT_MODAL_TITLE);
    }

    private Locator getOpenModal() {
        return getNewHostModal().or(getEditHostModal());
    }

    @Step("Type profile name: {profileName}")
    public HostFormPage typeProfileName(String profileName) {
        Locator field = modalComponent.getInput(getOpenModal(), "Profile Name");

        field.clear();
        field.fill(profileName);

        return this;
    }

    public Locator getProfileNameField() {
        return modalComponent.getInput(getOpenModal(), "Profile Name");
    }

    @Step("Type host address: {hostAddress}")
    public HostFormPage typeHostAddress(String hostAddress) {
        Locator field = modalComponent.getInput(getOpenModal(), "Host / IP Address *");

        field.clear();
        field.fill(hostAddress);

        return this;
    }

    public Locator getHostAddressField() {
        return modalComponent.getInput(getOpenModal(), "Host / IP Address *");
    }

    @Step("Type port: {port}")
    public HostFormPage typePort(String port) {
        Locator field = modalComponent.getInput(getOpenModal(), "Port");

        field.clear();
        field.fill(port);

        return this;
    }

    @Step("Type username: {username}")
    public HostFormPage typeUsername(String username) {
        Locator field = modalComponent.getInput(getOpenModal(), "Username *");

        field.clear();
        field.fill(username);

        return this;
    }

    public Locator getUsernameField() {
        return modalComponent.getInput(getOpenModal(), "Username *");
    }

    @Step("Type password")
    public HostFormPage typePassword(String password) {
        Locator field = modalComponent.getInput(getOpenModal(), "Password Authentication");

        field.clear();
        field.fill(password);

        return this;
    }

    public Locator getPasswordField() {
        return modalComponent.getInput(getOpenModal(), "Password Authentication");
    }

    public Locator getRemoveSavedPasswordButton() {
        return getOpenModal().getByRole(
                com.microsoft.playwright.options.AriaRole.BUTTON,
                new Locator.GetByRoleOptions().setName("Remove saved password"));
    }

    public Locator getHostAddressError() {
        return modalComponent.getFieldError(getOpenModal(), "Host / IP Address *");
    }

    public Locator getPortError() {
        return modalComponent.getFieldError(getOpenModal(), "Port");
    }

    public Locator getUsernameError() {
        return modalComponent.getFieldError(getOpenModal(), "Username *");
    }

    @Step("Cancel host profile")
    public void cancel() {
        buttonComponent.clickOnCancel(getOpenModal());
    }

    @Step("Save host profile")
    public void save() {
        buttonComponent.clickOnSave(getOpenModal());
    }
}
