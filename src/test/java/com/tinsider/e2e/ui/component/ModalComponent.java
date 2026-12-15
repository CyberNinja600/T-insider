package com.tinsider.e2e.ui.component;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

/**
 * Dialogs of the app (host, snippet, package and delete-confirmation dialogs).
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class ModalComponent extends BaseComponent {

    public ModalComponent(Page page) {
        super(page);
    }

    public Locator getModal(String title) {
        return page.locator(".modal-content")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                ".modal-header span",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(title)))));
    }

    /** A form field of a dialog, found through its label (labels are not bound to inputs). */
    public Locator getFormGroup(Locator modal, String label) {
        return modal.locator(".form-group")
                .filter(
                        new Locator.FilterOptions()
                                .setHas(
                                        page.locator(
                                                "label",
                                                new Page.LocatorOptions()
                                                        .setHasText(exactText(label)))));
    }

    public Locator getInput(Locator modal, String label) {
        return getFormGroup(modal, label).locator("input");
    }

    public Locator getTextArea(Locator modal, String label) {
        return getFormGroup(modal, label).locator("textarea");
    }

    /** The inline validation message under a form field. */
    public Locator getFieldError(Locator modal, String label) {
        return getFormGroup(modal, label).locator(".field-error");
    }

    public Locator getMessage(Locator modal) {
        return modal.locator(".modal-body");
    }
}
