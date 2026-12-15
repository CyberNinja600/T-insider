package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.SnippetPackageTestData;
import com.tinsider.e2e.ui.page.snippet.PackageFormPage;
import com.tinsider.e2e.ui.page.snippet.SnippetFormPage;
import com.tinsider.e2e.ui.page.snippet.SnippetsPage;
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
 * A snippet package through its whole life. The tests build on each other, so they run in order
 * and must not be retried or run in isolation: create the package, add a snippet to it, then
 * delete the snippet and the package.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Snippet Package Tests")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class SnippetPackageTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/snippet_package.csv";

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

    @Order(1)
    @Smoke
    @ParameterizedTest
    @Story("Create a snippet package")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = SnippetPackageTestData.class)
    void testCreateSnippetPackage(SnippetPackageTestData testData) {
        openSnippetsTab();
        snippetsPage.getButtonComponent().clickOnAddPackage();

        assertThat(packageFormPage.getModal()).isVisible();

        packageFormPage.typePackageName(testData.getPackageName()).save();

        assertThat(packageFormPage.getModal()).isHidden();
        assertThat(snippetsPage.getPackageSection(testData.getPackageName())).isVisible();
    }

    @Order(2)
    @Smoke
    @ParameterizedTest
    @Story("Add a snippet to the package")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = SnippetPackageTestData.class)
    void testAddSnippetToPackage(SnippetPackageTestData testData) {
        openSnippetsTab();
        snippetsPage.getButtonComponent().clickOnAddSnippet();

        assertThat(snippetFormPage.getModal()).isVisible();

        snippetFormPage
                .typeSnippetName(testData.getSnippetName())
                .selectPackage(testData.getPackageName())
                .typeSnippetCommand(testData.getSnippetCommand());

        assertThat(snippetFormPage.getSelectedPackage()).hasText(testData.getPackageName());

        snippetFormPage.save();

        assertThat(snippetFormPage.getModal()).isHidden();
        assertThat(snippetsPage.getSnippetCard(testData.getPackageName(), testData.getSnippetName()))
                .isVisible();
    }

    @Order(3)
    @Smoke
    @ParameterizedTest
    @Story("Delete the snippet of the package")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = SnippetPackageTestData.class)
    void testDeleteSnippet(SnippetPackageTestData testData) {
        openSnippetsTab();
        snippetsPage.clickOnDeleteSnippet(testData.getPackageName(), testData.getSnippetName());

        assertThat(snippetsPage.getDeleteSnippetModal()).isVisible();
        assertThat(snippetsPage.getModalComponent().getMessage(snippetsPage.getDeleteSnippetModal()))
                .hasText(testData.getExpectedMessage());

        snippetsPage.confirmDeleteSnippet();

        assertThat(snippetsPage.getDeleteSnippetModal()).isHidden();
        assertThat(snippetsPage.getSnippetCard(testData.getPackageName(), testData.getSnippetName()))
                .isHidden();
    }

    @Order(4)
    @Smoke
    @ParameterizedTest
    @Story("Delete the snippet package")
    @TestDataSource(id = "TC-4", files = CSV_PATH, targetType = SnippetPackageTestData.class)
    void testDeleteSnippetPackage(SnippetPackageTestData testData) {
        openSnippetsTab();
        snippetsPage.clickOnDeletePackage(testData.getPackageName());

        assertThat(snippetsPage.getDeletePackageModal()).isVisible();
        assertThat(snippetsPage.getModalComponent().getMessage(snippetsPage.getDeletePackageModal()))
                .hasText(testData.getExpectedMessage());

        snippetsPage.confirmDeletePackage();

        assertThat(snippetsPage.getDeletePackageModal()).isHidden();
        assertThat(snippetsPage.getPackageSection(testData.getPackageName())).isHidden();
    }
}
