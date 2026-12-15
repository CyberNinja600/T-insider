package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.HighlightTestData;
import com.tinsider.e2e.ui.page.highlight.HighlightFormPage;
import com.tinsider.e2e.ui.page.highlight.HighlightPackageFormPage;
import com.tinsider.e2e.ui.page.highlight.HighlightsPage;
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
 * A highlight package and rule through their whole life. The tests build on each other, so they
 * run in order and must not be retried or run in isolation: create the package, add a highlight to
 * it, edit it, find it, then delete the highlight and the package.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Highlight Lifecycle Tests")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class HighlightLifecycleTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/highlight_lifecycle.csv";

    private HighlightsPage highlightsPage;
    private HighlightPackageFormPage packageFormPage;
    private HighlightFormPage highlightFormPage;

    @Override
    protected void init() {
        highlightsPage = createInstance(HighlightsPage::new);
        packageFormPage = createInstance(HighlightPackageFormPage::new);
        highlightFormPage = createInstance(HighlightFormPage::new);
    }

    void openHighlighterTab() {
        highlightsPage.open();
        highlightsPage.getNavRailComponent().openHighlighter();
    }

    @Order(1)
    @Smoke
    @ParameterizedTest
    @Story("Create a highlight package")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = HighlightTestData.class)
    void testCreateHighlightPackage(HighlightTestData testData) {
        openHighlighterTab();
        highlightsPage.getButtonComponent().clickOnAddPackage();

        assertThat(packageFormPage.getModal()).isVisible();

        packageFormPage.typePackageName(testData.getPackageName()).save();

        assertThat(packageFormPage.getModal()).isHidden();
        assertThat(highlightsPage.getPackageSection(testData.getPackageName())).isVisible();
    }

    @Order(2)
    @Smoke
    @ParameterizedTest
    @Story("Create a highlight in the package")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = HighlightTestData.class)
    void testCreateHighlight(HighlightTestData testData) {
        openHighlighterTab();
        highlightsPage.getButtonComponent().clickOnAddHighlight();

        assertThat(highlightFormPage.getNewHighlightModal()).isVisible();

        highlightFormPage
                .typeRuleName(testData.getHighlightName())
                .typePattern(testData.getPattern())
                .typeColor(testData.getColor())
                .selectPackage(testData.getPackageName());

        assertThat(highlightFormPage.getSelectedPackage()).hasText(testData.getPackageName());

        highlightFormPage.save();

        assertThat(highlightFormPage.getNewHighlightModal()).isHidden();
        assertThat(
                        highlightsPage.getHighlightCard(
                                testData.getPackageName(), testData.getHighlightName()))
                .isVisible();
        assertThat(
                        highlightsPage
                                .getHighlightCard(testData.getPackageName(), testData.getHighlightName())
                                .locator(".host-username"))
                .hasText(testData.getColor());
    }

    @Order(3)
    @Smoke
    @ParameterizedTest
    @Story("Edit the highlight")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = HighlightTestData.class)
    void testEditHighlight(HighlightTestData testData) {
        openHighlighterTab();
        highlightsPage.clickOnContextMenuItem(
                testData.getPackageName(), testData.getHighlightName(), "Edit");

        assertThat(highlightFormPage.getEditHighlightModal()).isVisible();
        assertThat(highlightFormPage.getRuleNameField()).hasValue(testData.getHighlightName());
        assertThat(highlightFormPage.getPatternField()).hasValue(testData.getPattern());
        assertThat(highlightFormPage.getColorField()).hasValue(testData.getColor());
        assertThat(highlightFormPage.getSelectedPackage()).hasText(testData.getPackageName());

        highlightFormPage
                .typeRuleName(testData.getUpdatedHighlightName())
                .typePattern(testData.getUpdatedPattern())
                .save();

        assertThat(highlightFormPage.getEditHighlightModal()).isHidden();
        assertThat(
                        highlightsPage.getHighlightCard(
                                testData.getPackageName(), testData.getUpdatedHighlightName()))
                .isVisible();
        assertThat(
                        highlightsPage.getHighlightCard(
                                testData.getPackageName(), testData.getHighlightName()))
                .isHidden();
    }

    @Order(4)
    @Smoke
    @ParameterizedTest
    @Story("Find the highlight")
    @TestDataSource(id = "TC-4", files = CSV_PATH, targetType = HighlightTestData.class)
    void testFindHighlight(HighlightTestData testData) {
        openHighlighterTab();

        highlightsPage.search(testData.getUpdatedHighlightName());
        assertThat(
                        highlightsPage.getHighlightCard(
                                testData.getPackageName(), testData.getUpdatedHighlightName()))
                .isVisible();

        highlightsPage.search(testData.getUpdatedPattern());
        assertThat(
                        highlightsPage.getHighlightCard(
                                testData.getPackageName(), testData.getUpdatedHighlightName()))
                .isVisible();

        highlightsPage.search(testData.getUnknownSearchText());
        assertThat(highlightsPage.getAllHighlightCards()).hasCount(0);
    }

    @Order(5)
    @Smoke
    @ParameterizedTest
    @Story("Delete the highlight")
    @TestDataSource(id = "TC-5", files = CSV_PATH, targetType = HighlightTestData.class)
    void testDeleteHighlight(HighlightTestData testData) {
        openHighlighterTab();
        highlightsPage.clickOnContextMenuItem(
                testData.getPackageName(), testData.getUpdatedHighlightName(), "Delete");

        assertThat(highlightsPage.getDeleteHighlightModal()).isVisible();
        assertThat(highlightsPage.getModalComponent().getMessage(highlightsPage.getDeleteHighlightModal()))
                .hasText(testData.getExpectedMessage());

        highlightsPage.confirmDeleteHighlight();

        assertThat(highlightsPage.getDeleteHighlightModal()).isHidden();
        assertThat(
                        highlightsPage.getHighlightCard(
                                testData.getPackageName(), testData.getUpdatedHighlightName()))
                .isHidden();
    }

    @Order(6)
    @Smoke
    @ParameterizedTest
    @Story("Delete the highlight package")
    @TestDataSource(id = "TC-6", files = CSV_PATH, targetType = HighlightTestData.class)
    void testDeleteHighlightPackage(HighlightTestData testData) {
        openHighlighterTab();
        highlightsPage.clickOnDeletePackage(testData.getPackageName());

        assertThat(highlightsPage.getDeletePackageModal()).isVisible();
        assertThat(highlightsPage.getModalComponent().getMessage(highlightsPage.getDeletePackageModal()))
                .hasText(testData.getExpectedMessage());

        highlightsPage.confirmDeletePackage();

        assertThat(highlightsPage.getDeletePackageModal()).isHidden();
        assertThat(highlightsPage.getPackageSection(testData.getPackageName())).isHidden();
    }
}
