package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static com.tinsider.e2e.ui.helper.PatternHelper.exactText;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.ui.page.accesspoint.AccessPointsPage;
import com.tinsider.e2e.ui.page.session.SessionsPage;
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

/**
 * The Sessions tab lists the open terminal tabs with their connection status. Sessions live in the
 * browser page, so every test starts with none. The local shell is PowerShell and the failing
 * connection is a seeded host that refuses connections on localhost port 1.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Sessions Tests")
public class SessionsTest extends BaseUiTest {

    private static final String SHELL = "PowerShell";
    private static final String UNREACHABLE_HOST = "E2E Unreachable Host";

    private AccessPointsPage accessPointsPage;
    private SessionsPage sessionsPage;
    private TerminalWorkspacePage terminalWorkspacePage;

    private String unreachableHostId;

    @BeforeAll
    void seedHost() {
        unreachableHostId = AppApiClient.createHost(UNREACHABLE_HOST, "127.0.0.1", 1, "nobody");
    }

    @AfterAll
    void removeHost() {
        AppApiClient.deleteHost(unreachableHostId);
    }

    @Override
    protected void init() {
        accessPointsPage = createInstance(AccessPointsPage::new);
        sessionsPage = createInstance(SessionsPage::new);
        terminalWorkspacePage = createInstance(TerminalWorkspacePage::new);
    }

    void openLocalShell() {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
        accessPointsPage.clickOnConnectLocalShell(SHELL);

        assertThat(terminalWorkspacePage.getTab(SHELL)).isVisible();

        terminalWorkspacePage.waitForConnected();
        terminalWorkspacePage.returnToDashboard();
        sessionsPage.getNavRailComponent().openSessions();
    }

    @Smoke
    @Test
    @Story("Sessions tab is empty when nothing is open")
    void testSessionsTabIsEmptyWithoutSessions() {
        sessionsPage.open();
        sessionsPage.getNavRailComponent().openSessions();

        assertThat(sessionsPage.getNoSessionsMessage()).isVisible();
        assertThat(sessionsPage.getSessionCards()).hasCount(0);
    }

    @Smoke
    @Test
    @Story("A connected local shell shows as Connected")
    void testConnectedSessionShowsConnectedStatus() {
        openLocalShell();

        assertThat(sessionsPage.getSessionCard(SHELL)).isVisible();
        assertThat(sessionsPage.getSessionStatus(SHELL)).hasText(exactText("Connected"));
        assertThat(sessionsPage.getNoSessionsMessage()).hasCount(0);
    }

    @Regression
    @Test
    @Story("A host that cannot be reached shows as Connection failed")
    void testUnreachableHostShowsConnectionFailedStatus() {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
        accessPointsPage.clickOnConnect(UNREACHABLE_HOST);

        assertThat(terminalWorkspacePage.getTab(UNREACHABLE_HOST)).isVisible();

        terminalWorkspacePage.returnToDashboard();
        sessionsPage.getNavRailComponent().openSessions();

        assertThat(sessionsPage.getSessionStatus(UNREACHABLE_HOST))
                .hasText(exactText("Connection failed"));
    }

    @Regression
    @Test
    @Story("Open button returns to the terminal of the session")
    void testOpenButtonReturnsToTerminal() {
        openLocalShell();

        sessionsPage.clickOnOpen(SHELL);

        assertThat(terminalWorkspacePage.getTab(SHELL)).isVisible();
        assertThat(terminalWorkspacePage.getSidebar()).isVisible();
    }

    @Regression
    @Test
    @Story("Disconnect button closes the session")
    void testDisconnectButtonClosesSession() {
        openLocalShell();

        sessionsPage.clickOnDisconnect(SHELL);

        assertThat(sessionsPage.getSessionCard(SHELL)).isHidden();
        assertThat(sessionsPage.getNoSessionsMessage()).isVisible();
    }
}
