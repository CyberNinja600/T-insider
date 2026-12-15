package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Locator;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.SnippetValidationTestData;
import com.tinsider.e2e.ui.page.snippet.PackageFormPage;
import com.tinsider.e2e.ui.page.snippet.SnippetFormPage;
import com.tinsider.e2e.ui.page.snippet.SnippetsPage;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Regression;
import com.tinsider.e2e.util.tag.Validation;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.params.ParameterizedTest;

/**
 * Field validation of the package and snippet dialogs. Every test is independent: an invalid form
 * must show its inline errors, stay open, and save nothing.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Snippet Package Validation Tests")
public class SnippetPackageValidationTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/snippet_package_validation.csv";

    private SnippetsPage snippetsPage;
    private PackageFormPage packageFormPage;
    private SnippetFormPage snippetFormPage;

    @Override
    protected void init() {
        snippetsPage = createInstance(SnippetsPage::new);
        packageFormPage = createInstance(PackageFormPage::new);
        snippetFormPage = createInstance(SnippetFormPage::new);
    }

    void openSnippetsTab() {
        snippetsPage.open();
        snippetsPage.getNavRailComponent().openSnippets();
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

    void openPackageForm() {
        openSnippetsTab();
        snippetsPage.getButtonComponent().clickOnAddPackage();

        assertThat(packageFormPage.getModal()).isVisible();
    }

    void openSnippetForm() {
        openSnippetsTab();
        snippetsPage.getButtonComponent().clickOnAddSnippet();

        assertThat(snippetFormPage.getModal()).isVisible();
    }

    void assertInvalidPackageIsRejected(SnippetValidationTestData testData) {
        openPackageForm();

        packageFormPage.typePackageName(testData.getPackageName()).save();

        assertThat(packageFormPage.getModal()).isVisible();
        assertFieldError(packageFormPage.getPackageNameError(), testData.getPackageNameError());

        packageFormPage.cancel();

        assertThat(packageFormPage.getModal()).isHidden();
    }

    void assertInvalidSnippetIsRejected(SnippetValidationTestData testData) {
        openSnippetForm();

        snippetFormPage
                .typeSnippetName(testData.getSnippetName())
                .typeSnippetCommand(testData.getSnippetCommand())
                .save();

        assertThat(snippetFormPage.getModal()).isVisible();
        assertFieldError(snippetFormPage.getSnippetNameError(), testData.getSnippetNameError());
        assertFieldError(
                snippetFormPage.getSnippetCommandError(), testData.getSnippetCommandError());

        snippetFormPage.cancel();

        assertThat(snippetFormPage.getModal()).isHidden();
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank package name should trigger error")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testBlankPackageNameShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidPackageIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Whitespace only package name should trigger error")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testWhitespaceOnlyPackageNameShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidPackageIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank snippet name should trigger error")
    @TestDataSource(id = "TC-4", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testBlankSnippetNameShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidSnippetIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Whitespace only snippet name should trigger error")
    @TestDataSource(id = "TC-5", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testWhitespaceOnlySnippetNameShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidSnippetIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank snippet command should trigger error")
    @TestDataSource(id = "TC-6", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testBlankSnippetCommandShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidSnippetIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Whitespace only snippet command should trigger error")
    @TestDataSource(id = "TC-7", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testWhitespaceOnlySnippetCommandShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidSnippetIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Blank snippet name and command should trigger both errors")
    @TestDataSource(id = "TC-8", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testBlankSnippetNameAndCommandShouldTriggerError(SnippetValidationTestData testData) {
        assertInvalidSnippetIsRejected(testData);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Package name error should clear after typing")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testPackageNameErrorShouldClearAfterTyping(SnippetValidationTestData testData) {
        openPackageForm();
        packageFormPage.typePackageName(testData.getPackageName()).save();

        assertFieldError(packageFormPage.getPackageNameError(), testData.getPackageNameError());

        packageFormPage.typePackageName(testData.getCorrectedValue());

        assertThat(packageFormPage.getPackageNameError()).hasCount(0);
    }

    @Validation
    @Regression
    @ParameterizedTest
    @Story("Snippet name error should clear after typing")
    @TestDataSource(id = "TC-9", files = CSV_PATH, targetType = SnippetValidationTestData.class)
    void testSnippetNameErrorShouldClearAfterTyping(SnippetValidationTestData testData) {
        openSnippetForm();
        snippetFormPage
                .typeSnippetName(testData.getSnippetName())
                .typeSnippetCommand(testData.getSnippetCommand())
                .save();

        assertFieldError(snippetFormPage.getSnippetNameError(), testData.getSnippetNameError());

        snippetFormPage.typeSnippetName(testData.getCorrectedValue());

        assertThat(snippetFormPage.getSnippetNameError()).hasCount(0);
    }
}
