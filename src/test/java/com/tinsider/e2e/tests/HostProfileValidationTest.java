package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Locator;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.HostProfileValidationTestData;
import com.tinsider.e2e.ui.page.accesspoint.AccessPointsPage;
import com.tinsider.e2e.ui.page.accesspoint.HostFormPage;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Regression;
import com.tinsider.e2e.util.tag.Validation;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.params.ParameterizedTest;

/**
 * Field validation of the SSH host profile dialog. Every test is independent: an invalid form must
 * show its inline errors, stay open, and save nothing.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("SSH Host Profile Validation Tests")
public class HostProfileValidationTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/host_profile_validation.csv";

    private AccessPointsPage accessPointsPage;
    private HostFormPage hostFormPage;

    @Override
    protected void init() {
        accessPointsPage = createInstance(AccessPointsPage::new);
        hostFormPage = createInstance(HostFormPage::new);
    }

    void openNewHostForm() {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
        accessPointsPage.getButtonComponent().clickOnAdd();

        assertThat(hostFormPage.getNewHostModal()).isVisible();
    }

    void fillUpHostForm(HostProfileValidationTestData testData) {
        if (!testData.getHostName().isEmpty()) {
            hostFormPage.typeProfileName(testData.getHostName());
        }

        hostFormPage
                .typeHostAddress(testData.getHostAddress())
                .typePort(testData.getPort())
                .typeUsername(testData.getUsername());
    }

    /** An empty expected message means the field must not show an error. */
    void assertFieldError(Locator error, String expectedMessage) {
        if (expectedMessage.isEmpty()) {
            assertThat(error).hasCount(0);
        } else {
            assertThat(error).isVisible();
            assertThat(error).hasText(expectedMessage);
        }
    }

    void assertInvalidFormIsRejected(HostProfileValidationTestData testData) {
        openNewHostForm();
        fillUpHostForm(testData);
        hostFormPage.save();

        assertThat(hostFormPage.getNewHostModal()).isVisible();
        assertFieldError(hostFormPage.getHostAddressError(), testData.getHostAddressError());
        assertFieldError(hostFormPage.getPortError(), testData.getPortError());
        assertFieldError(hostFormPage.getUsernameError(), testData.getUsernameError());

        hostFormPage.cancel();

        assertThat(hostFormPage.getNewHostModal()).isHidden();
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank host address should trigger error")
    @TestDataSource(
            id = "TC-1",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testBlankHostAddressShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Whitespace only host address should trigger error")
    @TestDataSource(
            id = "TC-2",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testWhitespaceOnlyHostAddressShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank username should trigger error")
    @TestDataSource(
            id = "TC-3",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testBlankUsernameShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Whitespace only username should trigger error")
    @TestDataSource(
            id = "TC-4",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testWhitespaceOnlyUsernameShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Port zero should trigger error")
    @TestDataSource(
            id = "TC-5",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testPortZeroShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Port above 65535 should trigger error")
    @TestDataSource(
            id = "TC-6",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testPortAboveMaximumShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Negative port should trigger error")
    @TestDataSource(
            id = "TC-7",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testNegativePortShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank port should trigger error")
    @TestDataSource(
            id = "TC-8",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testBlankPortShouldTriggerError(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("All invalid fields should trigger all errors")
    @TestDataSource(
            id = "TC-9",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testAllInvalidFieldsShouldTriggerAllErrors(HostProfileValidationTestData testData) {
        assertInvalidFormIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Error should clear after correcting the host address")
    @TestDataSource(
            id = "TC-10",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testErrorShouldClearAfterCorrectingHostAddress(HostProfileValidationTestData testData) {
        openNewHostForm();
        fillUpHostForm(testData);
        hostFormPage.save();

        assertFieldError(hostFormPage.getHostAddressError(), testData.getHostAddressError());

        hostFormPage.typeHostAddress(testData.getCorrectedHostAddress());

        assertThat(hostFormPage.getHostAddressError()).hasCount(0);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank profile name should fall back to username at host")
    @TestDataSource(
            id = "TC-11",
            files = CSV_PATH,
            targetType = HostProfileValidationTestData.class)
    void testBlankProfileNameShouldFallBackToUsernameAtHost(
            HostProfileValidationTestData testData) {
        String generatedName = testData.getUsername() + "@" + testData.getHostAddress();

        openNewHostForm();
        fillUpHostForm(testData);
        hostFormPage.save();

        assertThat(hostFormPage.getNewHostModal()).isHidden();
        assertThat(accessPointsPage.getConnectionCard(generatedName)).isVisible();

        // clean up the host this test created
        accessPointsPage.clickOnDelete(generatedName);
        accessPointsPage.confirmDelete();

        assertThat(accessPointsPage.getConnectionCard(generatedName)).isHidden();
    }
}
