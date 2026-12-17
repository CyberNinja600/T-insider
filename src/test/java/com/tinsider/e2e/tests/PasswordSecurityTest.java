package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static com.tinsider.e2e.ui.helper.PatternHelper.wrappedText;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.config.ConfigurationManager;
import com.tinsider.e2e.testdata.ui.PasswordSecurityTestData;
import com.tinsider.e2e.ui.page.accesspoint.AccessPointsPage;
import com.tinsider.e2e.ui.page.accesspoint.HostFormPage;
import com.tinsider.e2e.ui.page.terminal.TerminalWorkspacePage;
import com.tinsider.e2e.util.api.AppApiClient;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Regression;
import com.tinsider.e2e.util.tag.Smoke;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.parallel.Isolated;
import org.junit.jupiter.params.ParameterizedTest;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Saved host passwords are encrypted and never shown. These tests read and rewrite the backend's
 * {@code hosts.json}, so they need {@code -Dtest.configDir=<config folder of the backend under
 * test>} (a throwaway folder, never the real config) and run on their own. Each test puts the file
 * back as it found it.
 *
 * @author khan.shams
 * @since 12/17/2026
 */
@Isolated
@Epic("Web")
@Feature("Password Security Tests")
public class PasswordSecurityTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/password_security.csv";

    private AccessPointsPage accessPointsPage;
    private HostFormPage hostFormPage;
    private TerminalWorkspacePage terminal;

    private Path hostsFile;
    private String originalHostsJson;

    @Override
    protected void init() {
        accessPointsPage = createInstance(AccessPointsPage::new);
        hostFormPage = createInstance(HostFormPage::new);
        terminal = createInstance(TerminalWorkspacePage::new);
    }

    @BeforeEach
    void rememberHostsFile() throws IOException {
        String configDir = ConfigurationManager.getConfigurationProps().testConfigDir();
        assumeTrue(
                configDir != null && !configDir.isBlank(),
                "Set -Dtest.configDir to the config folder of the backend under test");

        hostsFile = Paths.get(configDir).resolve("hosts.json");
        originalHostsJson =
                Files.exists(hostsFile) ? Files.readString(hostsFile, StandardCharsets.UTF_8) : "[]";
    }

    @AfterEach
    void restoreHostsFile() throws IOException {
        if (hostsFile != null && originalHostsJson != null) {
            Files.writeString(hostsFile, originalHostsJson, StandardCharsets.UTF_8);
        }
    }

    private String readHostsFile() throws IOException {
        return Files.readString(hostsFile, StandardCharsets.UTF_8);
    }

    private void writeHostsFile(String json) throws IOException {
        Files.writeString(hostsFile, json, StandardCharsets.UTF_8);
    }

    private String hostJson(
            PasswordSecurityTestData data, String id, String storedPassword) {
        return "[{\"id\":\""
                + id
                + "\",\"name\":\""
                + data.getHostName()
                + "\",\"ip\":\""
                + data.getHostAddress()
                + "\",\"port\":"
                + data.getPort()
                + ",\"username\":\""
                + data.getUsername()
                + "\",\"password\":\""
                + storedPassword
                + "\"}]";
    }

    void openAccessPoints() {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
    }

    void connectTo(String hostName) {
        openAccessPoints();
        accessPointsPage.search(hostName);
        accessPointsPage.clickOnConnect(hostName);

        assertThat(terminal.getTab(hostName)).isVisible();
    }

    @Smoke
    @ParameterizedTest
    @Story("Saved password is encrypted in the config file")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = PasswordSecurityTestData.class)
    void testSavedPasswordIsEncryptedInConfigFile(PasswordSecurityTestData testData)
            throws IOException {
        try {
            openAccessPoints();
            accessPointsPage.getButtonComponent().clickOnAdd();
            hostFormPage
                    .typeProfileName(testData.getHostName())
                    .typeHostAddress(testData.getHostAddress())
                    .typePort(testData.getPort())
                    .typeUsername(testData.getUsername())
                    .typePassword(testData.getPassword())
                    .save();

            assertThat(accessPointsPage.getConnectionCard(testData.getHostName())).isVisible();

            String file = readHostsFile();
            assertTrue(file.contains(testData.getHostName()), "the host is saved");
            assertFalse(file.contains(testData.getPassword()), "the password must not be readable");
            assertTrue(file.contains("enc:v1:"), "the password is stored encrypted");
        } finally {
            AppApiClient.deleteHostByName(testData.getHostName());
        }
    }

    @Smoke
    @ParameterizedTest
    @Story("Edit dialog does not reveal the saved password")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = PasswordSecurityTestData.class)
    void testEditDialogDoesNotRevealSavedPassword(PasswordSecurityTestData testData)
            throws IOException {
        String id =
                AppApiClient.createHost(
                        testData.getHostName(),
                        testData.getHostAddress(),
                        Integer.parseInt(testData.getPort()),
                        testData.getUsername(),
                        testData.getPassword());

        try {
            // the API only says that a password is saved
            String hostsResponse = page.request().get(configuredUrl("/api/hosts")).text();
            assertFalse(hostsResponse.contains(testData.getPassword()));
            assertFalse(hostsResponse.contains("enc:v1:"));
            assertTrue(hostsResponse.contains("\"hasPassword\": true"));

            openAccessPoints();
            accessPointsPage.clickOnEdit(testData.getHostName());

            assertThat(hostFormPage.getEditHostModal()).isVisible();
            assertThat(hostFormPage.getPasswordField()).hasValue("");
            assertThat(hostFormPage.getPasswordField())
                    .hasAttribute("placeholder", "Password saved - type to replace it");
            assertThat(hostFormPage.getRemoveSavedPasswordButton()).isVisible();

            String before = readHostsFile();
            hostFormPage.save();

            assertThat(hostFormPage.getEditHostModal()).isHidden();
            assertTrue(
                    readHostsFile().contains("enc:v1:"),
                    "saving without typing keeps the saved password");
            assertTrue(page.request().get(configuredUrl("/api/hosts")).text().contains("\"hasPassword\": true"));
            assertTrue(before.contains("enc:v1:"));
        } finally {
            AppApiClient.deleteHost(id);
        }
    }

    @Regression
    @ParameterizedTest
    @Story("Plain text passwords of older versions are encrypted and still work")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = PasswordSecurityTestData.class)
    void testLegacyPlainPasswordIsEncryptedAndStillWorks(PasswordSecurityTestData testData)
            throws IOException {
        writeHostsFile(hostJson(testData, "legacy-e2e", testData.getPassword()));

        // loading the hosts is what encrypts the old file
        String hostsResponse = page.request().get(configuredUrl("/api/hosts")).text();

        assertTrue(hostsResponse.contains(testData.getHostName()), "the host is still there");
        assertFalse(
                readHostsFile().contains("\"password\": \"" + testData.getPassword() + "\""));
        assertTrue(readHostsFile().contains("enc:v1:"));

        // and the user notices nothing: the password still logs in
        connectTo(testData.getHostName());
        terminal.waitForConnected();

        assertThat(terminal.getTerminalErrors()).hasCount(0);
    }

    @Regression
    @ParameterizedTest
    @Story("Wrong password shows a friendly message")
    @TestDataSource(id = "TC-4", files = CSV_PATH, targetType = PasswordSecurityTestData.class)
    void testWrongPasswordShowsFriendlyMessage(PasswordSecurityTestData testData)
            throws IOException {
        writeHostsFile(hostJson(testData, "wrong-e2e", testData.getWrongPassword()));

        connectTo(testData.getHostName());

        assertThat(terminal.getTerminalOutput())
                .containsText(wrappedText(testData.getExpectedMessage()));
        assertThat(terminal.getTerminalOutput())
                .not()
                .containsText(java.util.regex.Pattern.compile("\\[Error\\]|Exception|Failed to start session"));
    }

    @Regression
    @ParameterizedTest
    @Story("Unreadable saved password shows a friendly message")
    @TestDataSource(id = "TC-5", files = CSV_PATH, targetType = PasswordSecurityTestData.class)
    void testUnreadablePasswordShowsFriendlyMessage(PasswordSecurityTestData testData)
            throws IOException {
        // valid format, but encrypted with some other key
        String foreign = "enc:v1:" + "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo0NTY3ODkwYWJjZGVmZ2hpamtsbW5vcA==";
        writeHostsFile(hostJson(testData, "unreadable-e2e", foreign));

        connectTo(testData.getHostName());

        assertThat(terminal.getTerminalOutput())
                .containsText(wrappedText(testData.getExpectedMessage()));
        assertThat(terminal.getTerminalOutput())
                .not()
                .containsText(java.util.regex.Pattern.compile("\\[Error\\]|Exception|Failed to start session"));
    }

    private String configuredUrl(String path) {
        return ConfigurationManager.getConfigurationProps().baseUrl() + path;
    }
}
