package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.HighlightTestData;
import com.tinsider.e2e.ui.page.highlight.HighlightFormPage;
import com.tinsider.e2e.ui.page.highlight.HighlightsPage;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Validation;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.params.ParameterizedTest;

/**
 * Field validation of the highlight rule dialog. Every test is independent.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Highlight Validation Tests")
public class HighlightValidationTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/highlight_validation.csv";

    private HighlightsPage highlightsPage;
    private HighlightFormPage highlightFormPage;

    @Override
    protected void init() {
        highlightsPage = createInstance(HighlightsPage::new);
        highlightFormPage = createInstance(HighlightFormPage::new);
    }

    void openHighlightForm() {
        highlightsPage.open();
        highlightsPage.getNavRailComponent().openHighlighter();
        highlightsPage.getButtonComponent().clickOnAddHighlight();

        assertThat(highlightFormPage.getNewHighlightModal()).isVisible();
    }

    void assertInvalidHighlightIsRejected(HighlightTestData testData) {
        openHighlightForm();

        highlightFormPage.typePattern(testData.getPattern()).save();

        assertThat(highlightFormPage.getNewHighlightModal()).isVisible();
        assertThat(highlightFormPage.getPatternError()).hasText(testData.getPatternError());

        highlightFormPage.cancel();

        assertThat(highlightFormPage.getNewHighlightModal()).isHidden();
    }

    @Validation
    @ParameterizedTest
    @Story("Blank match pattern should trigger error")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = HighlightTestData.class)
    void testBlankMatchPatternShouldTriggerError(HighlightTestData testData) {
        assertInvalidHighlightIsRejected(testData);
    }

    @Validation
    @ParameterizedTest
    @Story("Whitespace only match pattern should trigger error")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = HighlightTestData.class)
    void testWhitespaceOnlyMatchPatternShouldTriggerError(HighlightTestData testData) {
        assertInvalidHighlightIsRejected(testData);
    }

    @Validation
    @ParameterizedTest
    @Story("Pattern error should clear after typing")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = HighlightTestData.class)
    void testPatternErrorShouldClearAfterTyping(HighlightTestData testData) {
        openHighlightForm();
        highlightFormPage.typePattern(testData.getPattern()).save();

        assertThat(highlightFormPage.getPatternError()).hasText(testData.getPatternError());

        highlightFormPage.typePattern(testData.getCorrectedValue());

        assertThat(highlightFormPage.getPatternError()).hasCount(0);
    }
}
