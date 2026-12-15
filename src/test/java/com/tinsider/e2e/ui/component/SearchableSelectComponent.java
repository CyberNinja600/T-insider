package com.tinsider.e2e.ui.component;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;

import io.qameta.allure.Step;

/**
 * The searchable dropdown used for packages, themes and shells.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class SearchableSelectComponent extends BaseComponent {

    public SearchableSelectComponent(Page page) {
        super(page);
    }

    public Locator getSelectedLabel(Locator formGroup) {
        return formGroup.locator(".combo-label");
    }

    @Step("Select dropdown option: {option}")
    public void select(Locator formGroup, String option) {
        formGroup.locator(".combo-box").click();
        page.locator(".searchable-combo-popup .search-input").fill(option);
        page.locator(
                        ".searchable-combo-popup .th-sp-option",
                        new Page.LocatorOptions().setHasText(exactText(option)))
                .click();
        attachScreenshotOnReport("After selecting dropdown option");
    }
}
