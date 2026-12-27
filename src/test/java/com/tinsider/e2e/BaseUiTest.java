package com.tinsider.e2e;

import static com.tinsider.e2e.report.AllureManager.setAllureEnvironmentInfo;

import static org.junit.jupiter.api.TestInstance.Lifecycle;

import com.microsoft.playwright.Browser;
import com.microsoft.playwright.BrowserContext;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.Playwright;

import com.tinsider.e2e.config.ConfigurationManager;
import com.tinsider.e2e.ui.factory.PageFactory;
import com.tinsider.e2e.ui.page.BasePage;
import com.tinsider.e2e.ui.page.DashboardPage;

import io.qameta.allure.Attachment;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.extension.AfterTestExecutionCallback;
import org.junit.jupiter.api.extension.RegisterExtension;

import java.util.Arrays;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
@TestInstance(Lifecycle.PER_CLASS)
public abstract class BaseUiTest {

    protected DashboardPage dashboardPage;
    protected Browser browser;
    protected Page page;

    @RegisterExtension
    AfterTestExecutionCallback callback =
            context -> {
                Optional<Throwable> exception = context.getExecutionException();

                if (exception.isPresent()) {
                    captureScreenshotOnFailure();
                }
            };

    private Playwright playwright;
    private BrowserContext browserContext;

    @Attachment(value = "Failed Test Case Screenshot", type = "image/png")
    protected byte[] captureScreenshotOnFailure() {
        return page != null ? page.screenshot() : new byte[0];
    }

    protected void init() {}

    protected <T extends BasePage> T createInstance(Supplier<T> supplier) {
        return PageFactory.initPage(page, supplier);
    }

    @BeforeAll
    public void setupAll() {
        playwright = Playwright.create();
        browser = ConfigurationManager.getBrowser(playwright);

        setAllureEnvironmentInfo();
    }

    @BeforeEach
    void setupEach() {
        browserContext =
                browser.newContext(
                        new Browser.NewContextOptions()
                                .setPermissions(
                                        Arrays.asList("clipboard-read", "clipboard-write")));
        page = browserContext.newPage();

        dashboardPage = createInstance(DashboardPage::new);

        init();
    }

    @AfterEach
    void teardownEach() {
        page.close();
        browserContext.close();
    }

    @AfterAll
    public void teardownAll() {
        browser.close();
        playwright.close();
    }
}
