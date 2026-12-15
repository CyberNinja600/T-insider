package com.tinsider.e2e.ui.component;

import com.microsoft.playwright.Page;

import io.qameta.allure.Allure;

import java.io.ByteArrayInputStream;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public abstract class BaseComponent {

    protected Page page;

    protected BaseComponent(Page page) {
        this.page = page;
    }

    public byte[] captureScreenshot() {
        return page.screenshot(new Page.ScreenshotOptions().setFullPage(true));
    }

    public void attachScreenshotOnReport(String stepName) {
        Allure.attachment(stepName, new ByteArrayInputStream(captureScreenshot()));
    }
}
