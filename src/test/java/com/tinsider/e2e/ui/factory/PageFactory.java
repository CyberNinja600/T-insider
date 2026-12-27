package com.tinsider.e2e.ui.factory;

import com.microsoft.playwright.Page;

import com.tinsider.e2e.ui.page.BasePage;

import java.util.function.Supplier;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public final class PageFactory {

    private PageFactory() {}

    public static <T extends BasePage> T initPage(Page page, Supplier<T> supplier) {
        try {
            T instance = supplier.get();
            instance.setAndConfigurePage(page);
            instance.initComponents();

            return instance;
        } catch (Exception e) {
            throw new RuntimeException("Page class instantiation failed.", e);
        }
    }
}
