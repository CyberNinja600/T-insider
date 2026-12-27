package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;
import static com.tinsider.e2e.ui.helper.PatternHelper.wrappedText;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.ui.page.accesspoint.AccessPointsPage;
import com.tinsider.e2e.ui.page.settings.SettingsPage;
import com.tinsider.e2e.ui.page.terminal.TerminalWorkspacePage;
import com.tinsider.e2e.util.api.AppApiClient;
import com.tinsider.e2e.util.tag.Regression;
import com.tinsider.e2e.util.tag.Smoke;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.parallel.ResourceAccessMode;
import org.junit.jupiter.api.parallel.ResourceLock;

import java.util.regex.Pattern;

/**
 * Terminal mode on a local PowerShell: snippet run and paste, the auto-enter setting, highlights
 * (single rule, whole package, case sensitivity) and the toolbar. The snippets and highlights are
 * seeded through the API and removed afterwards. One test changes the shared auto-enter setting,
 * so the class holds the {@code app-settings} lock.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Terminal Mode Tests")
@ResourceLock(value = "app-settings", mode = ResourceAccessMode.READ_WRITE)
public class TerminalModeTest extends BaseUiTest {

    private static final String SHELL = "PowerShell";

    private static final String SNIPPET_PACKAGE = "E2E Terminal Snippets";
    private static final String SNIPPET_NAME = "E2E Multiply";
    private static final String SNIPPET_COMMAND = "Write-Output (1234*5)";
    private static final String SNIPPET_OUTPUT = "6170";

    private static final String HIGHLIGHT_PACKAGE = "E2E Terminal Highlights";
    private static final String ALPHA_NAME = "E2E Mark Alpha";
    private static final String ALPHA_WORD = "MARKALPHA";
    private static final String ALPHA_COLOR = "#00C8FF";
    private static final String BETA_NAME = "E2E Mark Beta";
    private static final String BETA_WORD = "MARKBETA";
    private static final String BETA_COLOR = "#FF00AA";

    private AccessPointsPage accessPointsPage;
    private TerminalWorkspacePage terminal;
    private SettingsPage settingsPage;

    private String snippetPackageId;
    private String snippetId;
    private String highlightPackageId;
    private String alphaId;
    private String betaId;

    @BeforeAll
    void seedData() {
        snippetPackageId = AppApiClient.createSnippetPackage(SNIPPET_PACKAGE);
        snippetId = AppApiClient.createSnippet(SNIPPET_NAME, SNIPPET_COMMAND, snippetPackageId);
        highlightPackageId = AppApiClient.createHighlightPackage(HIGHLIGHT_PACKAGE);
        alphaId =
                AppApiClient.createHighlight(ALPHA_NAME, ALPHA_WORD, ALPHA_COLOR, highlightPackageId);
        betaId = AppApiClient.createHighlight(BETA_NAME, BETA_WORD, BETA_COLOR, highlightPackageId);
    }

    @AfterAll
    void removeData() {
        AppApiClient.deleteSnippet(snippetId);
        AppApiClient.deleteSnippetPackage(snippetPackageId);
        AppApiClient.deleteHighlight(alphaId);
        AppApiClient.deleteHighlight(betaId);
        AppApiClient.deleteHighlightPackage(highlightPackageId);
    }

    @Override
    protected void init() {
        accessPointsPage = createInstance(AccessPointsPage::new);
        terminal = createInstance(TerminalWorkspacePage::new);
        settingsPage = createInstance(SettingsPage::new);
    }

    void openTerminal() {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
        accessPointsPage.clickOnConnectLocalShell(SHELL);

        assertThat(terminal.getTab(SHELL)).isVisible();

        terminal.waitForConnected();
    }

    void openHighlightsTab() {
        terminal.openSidebarTab("Highlights");
        terminal.expandHighlightGroup(HIGHLIGHT_PACKAGE);
    }

    // ---- snippets ----

    @Smoke
    @Test
    @Story("The sidebar lists the snippets of a package")
    void testSidebarListsSnippets() {
        openTerminal();

        assertThat(terminal.getSidebarPackage(SNIPPET_PACKAGE)).isVisible();
        assertThat(terminal.getSidebarSnippetCard(SNIPPET_NAME)).isVisible();
        assertThat(terminal.getSidebarSnippetCard(SNIPPET_NAME).locator(".snippet-preview"))
                .hasText(SNIPPET_COMMAND);
    }

    @Regression
    @Test
    @Story("The sidebar search filters snippets")
    void testSidebarSearchFiltersSnippets() {
        openTerminal();

        terminal.getSidebarSearch().fill(SNIPPET_NAME);
        assertThat(terminal.getSidebarSnippetCard(SNIPPET_NAME)).isVisible();

        terminal.getSidebarSearch().fill("no-such-snippet-xyz");
        assertThat(terminal.getSidebarSnippetCard(SNIPPET_NAME)).hasCount(0);
    }

    @Smoke
    @Test
    @Story("Run snippet sends the command and presses Enter")
    void testRunSnippetExecutesCommand() {
        openTerminal();

        terminal.runSnippet(SNIPPET_NAME);

        assertThat(terminal.getTerminalOutput()).containsText(wrappedText(SNIPPET_COMMAND));
        assertThat(terminal.getTerminalOutput()).containsText(Pattern.compile(SNIPPET_OUTPUT));
    }

    @Smoke
    @Test
    @Story("Paste without enter types the command but does not run it")
    void testPasteSnippetDoesNotExecuteCommand() {
        openTerminal();

        terminal.pasteSnippet(SNIPPET_NAME);

        assertThat(terminal.getTerminalOutput()).containsText(wrappedText(SNIPPET_COMMAND));
        assertThat(terminal.getTerminalOutput()).not().containsText(SNIPPET_OUTPUT);

        terminal.pressEnterInTerminal();

        assertThat(terminal.getTerminalOutput()).containsText(Pattern.compile(SNIPPET_OUTPUT));
    }

    @Regression
    @Test
    @Story("Run snippet only pastes the command when auto-enter is off")
    void testRunSnippetWithAutoEnterOff() {
        openTerminal();
        settingsPage.open();
        boolean original = settingsPage.getAutoEnterCheckbox().isChecked();

        try {
            settingsPage.getAutoEnterCheckbox().setChecked(false);
            settingsPage.close();

            terminal.runSnippet(SNIPPET_NAME);

            assertThat(terminal.getTerminalOutput()).containsText(wrappedText(SNIPPET_COMMAND));
            assertThat(terminal.getTerminalOutput()).not().containsText(SNIPPET_OUTPUT);
        } finally {
            if (!settingsPage.getModal().isVisible()) {
                settingsPage.open();
            }

            settingsPage.getAutoEnterCheckbox().setChecked(original);
            settingsPage.close();
        }
    }

    // ---- highlights ----

    @Smoke
    @Test
    @Story("The highlights tab lists the highlight packages")
    void testHighlightsTabListsPackages() {
        openTerminal();
        openHighlightsTab();

        assertThat(terminal.getHighlightGroup(HIGHLIGHT_PACKAGE)).isVisible();
        assertThat(terminal.getHighlightCard(HIGHLIGHT_PACKAGE, ALPHA_NAME)).isVisible();
        assertThat(terminal.getHighlightCard(HIGHLIGHT_PACKAGE, BETA_NAME)).isVisible();
        assertThat(terminal.getHighlightCard(HIGHLIGHT_PACKAGE, ALPHA_NAME))
                .not()
                .hasClass(Pattern.compile("active"));
    }

    @Smoke
    @Test
    @Story("Activating a highlight colors matching text in the terminal")
    void testActivateHighlightColorsTerminalText() {
        openTerminal();
        openHighlightsTab();

        terminal.typeInTerminal("echo " + ALPHA_WORD + " " + BETA_WORD);

        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(0);

        terminal.toggleHighlight(HIGHLIGHT_PACKAGE, ALPHA_NAME);

        assertThat(terminal.getHighlightCard(HIGHLIGHT_PACKAGE, ALPHA_NAME))
                .hasClass(Pattern.compile("(^|\\s)active"));
        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(ALPHA_WORD.length());
        assertThat(terminal.getHighlightedText(BETA_COLOR)).hasCount(0);

        terminal.toggleHighlight(HIGHLIGHT_PACKAGE, ALPHA_NAME);

        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(0);
    }

    @Regression
    @Test
    @Story("One active highlight marks its package as partially active")
    void testSingleActiveHighlightMarksPackagePartiallyActive() {
        openTerminal();
        openHighlightsTab();

        terminal.toggleHighlight(HIGHLIGHT_PACKAGE, ALPHA_NAME);

        assertThat(terminal.getHighlightGroup(HIGHLIGHT_PACKAGE))
                .hasClass(Pattern.compile("partial-active"));
    }

    @Smoke
    @Test
    @Story("Activating a package activates all of its highlights")
    void testActivatePackageActivatesAllHighlights() {
        openTerminal();
        openHighlightsTab();

        terminal.typeInTerminal("echo " + ALPHA_WORD + " " + BETA_WORD);
        terminal.toggleHighlightGroup(HIGHLIGHT_PACKAGE);

        assertThat(terminal.getHighlightGroup(HIGHLIGHT_PACKAGE))
                .hasClass(Pattern.compile("all-active"));
        assertThat(terminal.getHighlightCard(HIGHLIGHT_PACKAGE, ALPHA_NAME))
                .hasClass(Pattern.compile("(^|\\s)active"));
        assertThat(terminal.getHighlightCard(HIGHLIGHT_PACKAGE, BETA_NAME))
                .hasClass(Pattern.compile("(^|\\s)active"));
        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(ALPHA_WORD.length());
        assertThat(terminal.getHighlightedText(BETA_COLOR)).hasCount(BETA_WORD.length());

        terminal.toggleHighlightGroup(HIGHLIGHT_PACKAGE);

        assertThat(terminal.getHighlightGroup(HIGHLIGHT_PACKAGE))
                .not()
                .hasClass(Pattern.compile("all-active|partial-active"));
        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(0);
        assertThat(terminal.getHighlightedText(BETA_COLOR)).hasCount(0);
    }

    @Regression
    @Test
    @Story("Turning case-insensitive matching off stops lower case matches")
    void testCaseSensitivityToggle() {
        openTerminal();
        openHighlightsTab();

        terminal.typeInTerminal("echo " + ALPHA_WORD.toLowerCase());
        terminal.toggleHighlight(HIGHLIGHT_PACKAGE, ALPHA_NAME);

        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(ALPHA_WORD.length());

        terminal.toggleHighlightCase(HIGHLIGHT_PACKAGE, ALPHA_NAME);

        assertThat(terminal.getHighlightedText(ALPHA_COLOR)).hasCount(0);
    }

    @Regression
    @Test
    @Story("Switching sidebar tabs clears the search text")
    void testSwitchingSidebarTabClearsSearch() {
        openTerminal();

        terminal.getSidebarSearch().fill(SNIPPET_NAME);
        terminal.openSidebarTab("Highlights");

        assertThat(terminal.getSidebarSearch()).hasValue("");
    }

    // ---- toolbar ----

    @Regression
    @Test
    @Story("The sidebar can be hidden and shown")
    void testToggleSidebar() {
        openTerminal();

        terminal.getToolbarButton("Hide Sidebar").click();

        assertThat(terminal.getToolbarButton("Show Sidebar")).isVisible();
        assertThat(terminal.getSidebar().locator("xpath=.."))
                .hasAttribute("aria-hidden", "true");

        terminal.getToolbarButton("Show Sidebar").click();

        assertThat(terminal.getSidebar().locator("xpath=.."))
                .hasAttribute("aria-hidden", "false");
    }

    @Regression
    @Test
    @Story("Zoom in, zoom out and reset change the terminal zoom level")
    void testZoom() {
        openTerminal();

        assertThat(terminal.getZoomLevel()).hasText(exactText("100%"));

        terminal.getToolbarButton("Zoom In (Ctrl +)").click();
        assertThat(terminal.getZoomLevel()).not().hasText(exactText("100%"));

        terminal.getToolbarButton("Reset Zoom (Ctrl 0)").click();
        assertThat(terminal.getZoomLevel()).hasText(exactText("100%"));

        terminal.getToolbarButton("Zoom Out (Ctrl -)").click();
        assertThat(terminal.getZoomLevel()).not().hasText(exactText("100%"));
    }

    @Regression
    @Test
    @Story("Return to the dashboard and back to the active terminal")
    void testSwitchBetweenDashboardAndTerminal() {
        openTerminal();

        terminal.returnToDashboard();

        assertThat(terminal.getAppTitle()).isVisible();
        assertThat(terminal.getTab(SHELL)).isHidden();

        terminal.getToolbarButton("Switch to Active Terminal").click();

        assertThat(terminal.getTab(SHELL)).isVisible();
        assertThat(terminal.getSidebar()).isVisible();
    }
}
