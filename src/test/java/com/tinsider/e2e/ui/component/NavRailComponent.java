package com.tinsider.e2e.ui.component;

import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;

import io.qameta.allure.Step;

/**
 * Left navigation rail of the dashboard.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public class NavRailComponent extends BaseComponent {

    public NavRailComponent(Page page) {
        super(page);
    }

    private void openTab(String label) {
        page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName(exactText(label)))
                .click();
    }

    @Step("Open 'Access Points' tab")
    public void openAccessPoints() {
        openTab("Access Points");
        attachScreenshotOnReport("After opening 'Access Points' tab");
    }

    @Step("Open 'Sessions' tab")
    public void openSessions() {
        openTab("Sessions");
        attachScreenshotOnReport("After opening 'Sessions' tab");
    }

    @Step("Open 'Highlighter' tab")
    public void openHighlighter() {
        openTab("Highlighter");
        attachScreenshotOnReport("After opening 'Highlighter' tab");
    }

    @Step("Open 'Snippets' tab")
    public void openSnippets() {
        openTab("Snippets");
        attachScreenshotOnReport("After opening 'Snippets' tab");
    }
}
