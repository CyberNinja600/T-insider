package com.tinsider.e2e.ui.component;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Mouse;
import com.microsoft.playwright.Page;

import io.qameta.allure.Step;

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

    /** A point on the dark backdrop, away from every dialog. */
    private static final double BACKDROP_X = 5;
    private static final double BACKDROP_Y = 5;

    @Step("Select the text of the field by dragging it and release the mouse outside the dialog")
    public void dragSelectAndReleaseOutside(Locator input) {
        com.microsoft.playwright.options.BoundingBox box = input.boundingBox();

        page.mouse().move(box.x + 8, box.y + box.height / 2);
        page.mouse().down();
        page.mouse().move(box.x + box.width / 2, box.y + box.height / 2, new Mouse.MoveOptions().setSteps(5));
        page.mouse().move(BACKDROP_X, BACKDROP_Y, new Mouse.MoveOptions().setSteps(10));
        page.mouse().up();
        waitForCloseAnimation();
    }

    /**
     * A closing dialog stays visible while it fades out (180 ms). Wait it out, so "still open"
     * assertions cannot pass just because the dialog has not disappeared yet.
     */
    public void waitForCloseAnimation() {
        page.waitForTimeout(500);
    }

    @Step("Click on the backdrop outside the dialog")
    public void clickOutside() {
        page.mouse().click(BACKDROP_X, BACKDROP_Y);
    }

    /** True while the dialog plays the bounce that tells the user a click outside does nothing. */
    public boolean isBouncing() {
        return (Boolean)
                page.evaluate(
                        "() => Array.from(document.querySelectorAll('.modal-content')).some(el =>"
                                + " el.getAnimations().some(a => a.effect.getKeyframes()"
                                + ".some(k => k.transform === 'scale(1.035)')))");
    }

    public Locator getMessage(Locator modal) {
        return modal.locator(".modal-body");
    }
}
