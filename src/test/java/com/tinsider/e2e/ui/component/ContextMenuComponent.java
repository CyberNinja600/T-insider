package com.tinsider.e2e.ui.component;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.MouseButton;

import io.qameta.allure.Step;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public class ContextMenuComponent extends BaseComponent {

    public ContextMenuComponent(Page page) {
        super(page);
    }

    @Step("Right click on item")
    public void openOn(Locator item) {
        item.click(new Locator.ClickOptions().setButton(MouseButton.RIGHT));
        attachScreenshotOnReport("After opening context menu");
    }

    public Locator getMenu() {
        return page.locator(".context-menu");
    }

    public Locator getItem(String label) {
        // the label span only: the whole item also holds the icon glyph
        return getMenu()
                .locator(
                        ".menu-item-label",
                        new Locator.LocatorOptions().setHasText(exactText(label)));
    }

    @Step("Click on context menu item: {label}")
    public void clickOnItem(String label) {
        getItem(label).click();
    }
}
