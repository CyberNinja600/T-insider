package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.AccessPointTestData;
import com.tinsider.e2e.ui.page.accesspoint.AccessPointsPage;
import com.tinsider.e2e.ui.page.accesspoint.HostFormPage;
import com.tinsider.e2e.ui.page.terminal.TerminalWorkspacePage;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Smoke;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.params.ParameterizedTest;

/**
 * One connection through its whole life. The tests build on each other, so they run in order and
 * must not be retried or run in isolation: create, edit, find it in access points, connect to it,
 * then delete it.
 *
 * <p>The connect step uses the public demo SSH server test.rebex.net (user demo, password
 * password), so it needs internet access. Change the host in {@code access_point_lifecycle.csv} to
 * use another server.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Access Point Lifecycle Tests")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class AccessPointLifecycleTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/access_point_lifecycle.csv";

    private AccessPointsPage accessPointsPage;
    private HostFormPage hostFormPage;
    private TerminalWorkspacePage terminalWorkspacePage;

    @Override
    protected void init() {
        accessPointsPage = createInstance(AccessPointsPage::new);
        hostFormPage = createInstance(HostFormPage::new);
        terminalWorkspacePage = createInstance(TerminalWorkspacePage::new);
    }

    void openAccessPointsTab() {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
    }

    @Order(1)
    @Smoke
    @ParameterizedTest
    @Story("Create a remote connection")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = AccessPointTestData.class)
    void testCreateRemoteConnection(AccessPointTestData testData) {
        openAccessPointsTab();
        accessPointsPage.getButtonComponent().clickOnAdd();

        assertThat(hostFormPage.getNewHostModal()).isVisible();

        hostFormPage
                .typeProfileName(testData.getHostName())
                .typeHostAddress(testData.getHostAddress())
                .typePort(testData.getPort())
                .typeUsername(testData.getUsername())
                .typePassword(testData.getPassword())
                .typeTags(testData.getTags())
                .save();

        assertThat(hostFormPage.getNewHostModal()).isHidden();
        assertThat(accessPointsPage.getConnectionCard(testData.getHostName())).isVisible();
        assertThat(accessPointsPage.getConnectionPreview(testData.getHostName()))
                .hasText(testData.getUsername() + "@" + testData.getHostAddress());
    }

    @Order(2)
    @Smoke
    @ParameterizedTest
    @Story("Edit the remote connection")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = AccessPointTestData.class)
    void testEditRemoteConnection(AccessPointTestData testData) {
        openAccessPointsTab();
        accessPointsPage.clickOnEdit(testData.getHostName());

        assertThat(hostFormPage.getEditHostModal()).isVisible();
        assertThat(hostFormPage.getProfileNameField()).hasValue(testData.getHostName());
        assertThat(hostFormPage.getHostAddressField()).hasValue(testData.getHostAddress());
        assertThat(hostFormPage.getUsernameField()).hasValue(testData.getUsername());

        hostFormPage
                .typeProfileName(testData.getUpdatedHostName())
                .typeUsername(testData.getUpdatedUsername())
                .save();

        assertThat(hostFormPage.getEditHostModal()).isHidden();
        assertThat(accessPointsPage.getConnectionCard(testData.getUpdatedHostName())).isVisible();
        assertThat(accessPointsPage.getConnectionCard(testData.getHostName())).isHidden();
        assertThat(accessPointsPage.getConnectionPreview(testData.getUpdatedHostName()))
                .hasText(testData.getUpdatedUsername() + "@" + testData.getHostAddress());
    }

    @Order(3)
    @Smoke
    @ParameterizedTest
    @Story("Find the connection in access points")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = AccessPointTestData.class)
    void testFindConnectionInAccessPoints(AccessPointTestData testData) {
        openAccessPointsTab();

        accessPointsPage.search(testData.getUpdatedHostName());
        assertThat(accessPointsPage.getConnectionCard(testData.getUpdatedHostName())).isVisible();
        assertThat(accessPointsPage.getConnectionCards()).hasCount(1);

        accessPointsPage.search(testData.getUpdatedUsername());
        assertThat(accessPointsPage.getConnectionCard(testData.getUpdatedHostName())).isVisible();

        accessPointsPage.search(testData.getUnknownSearchText());
        assertThat(accessPointsPage.getConnectionCards()).hasCount(0);
        assertThat(accessPointsPage.getNoMatchingHostsMessage()).isVisible();
    }

    @Order(4)
    @Smoke
    @ParameterizedTest
    @Story("Connect to the remote connection")
    @TestDataSource(id = "TC-4", files = CSV_PATH, targetType = AccessPointTestData.class)
    void testConnectToRemoteConnection(AccessPointTestData testData) {
        openAccessPointsTab();
        accessPointsPage.search(testData.getUpdatedHostName());
        accessPointsPage.clickOnConnect(testData.getUpdatedHostName());

        assertThat(terminalWorkspacePage.getTab(testData.getUpdatedHostName())).isVisible();

        terminalWorkspacePage.waitForConnected();

        assertThat(terminalWorkspacePage.getTerminalErrors()).hasCount(0);
        assertThat(terminalWorkspacePage.getTerminalDisconnectedNotice()).hasCount(0);

        terminalWorkspacePage.closeTab(testData.getUpdatedHostName());

        assertThat(terminalWorkspacePage.getTab(testData.getUpdatedHostName())).isHidden();
    }

    @Order(5)
    @Smoke
    @ParameterizedTest
    @Story("Delete the remote connection")
    @TestDataSource(id = "TC-5", files = CSV_PATH, targetType = AccessPointTestData.class)
    void testDeleteRemoteConnection(AccessPointTestData testData) {
        openAccessPointsTab();
        accessPointsPage.clickOnDelete(testData.getUpdatedHostName());

        assertThat(accessPointsPage.getDeleteHostModal()).isVisible();
        assertThat(accessPointsPage.getModalComponent().getMessage(accessPointsPage.getDeleteHostModal()))
                .hasText(testData.getExpectedMessage());

        accessPointsPage.confirmDelete();

        assertThat(accessPointsPage.getDeleteHostModal()).isHidden();
        assertThat(accessPointsPage.getConnectionCard(testData.getUpdatedHostName())).isHidden();

        openAccessPointsTab();

        assertThat(accessPointsPage.getConnectionCard(testData.getUpdatedHostName())).isHidden();
    }
}
