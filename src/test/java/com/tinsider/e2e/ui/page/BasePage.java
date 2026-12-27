package com.tinsider.e2e.ui.page;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.LoadState;

import com.tinsider.e2e.config.ConfigurationManager;
import com.tinsider.e2e.config.ConfigurationProps;
import com.tinsider.e2e.ui.component.ButtonComponent;
import com.tinsider.e2e.ui.component.ContextMenuComponent;
import com.tinsider.e2e.ui.component.ModalComponent;
import com.tinsider.e2e.ui.component.NavRailComponent;
import com.tinsider.e2e.ui.component.SearchableSelectComponent;

import io.qameta.allure.Allure;
import io.qameta.allure.Step;
import lombok.Getter;

import java.io.ByteArrayInputStream;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public abstract class BasePage {

    protected Page page;
    protected ConfigurationProps configuration = ConfigurationManager.getConfigurationProps();

    @Getter
    protected ButtonComponent buttonComponent;

    @Getter
    protected NavRailComponent navRailComponent;

    @Getter
    protected ModalComponent modalComponent;

    @Getter
    protected ContextMenuComponent contextMenuComponent;

    @Getter
    protected SearchableSelectComponent searchableSelectComponent;

    public void setAndConfigurePage(Page page) {
        this.page = page;

        page.setDefaultTimeout(configuration.pwTimeout());
    }

    public void initComponents() {
        buttonComponent = new ButtonComponent(page);
        navRailComponent = new NavRailComponent(page);
        modalComponent = new ModalComponent(page);
        contextMenuComponent = new ContextMenuComponent(page);
        searchableSelectComponent = new SearchableSelectComponent(page);
    }

    public byte[] captureScreenshot() {
        return page.screenshot(new Page.ScreenshotOptions().setFullPage(true));
    }

    public void attachScreenshotOnReport(String stepName) {
        Allure.attachment(stepName, new ByteArrayInputStream(captureScreenshot()));
    }

    @Step("Wait for page to load")
    public void waitForLoad() {
        page.waitForLoadState(LoadState.NETWORKIDLE);
    }
}
