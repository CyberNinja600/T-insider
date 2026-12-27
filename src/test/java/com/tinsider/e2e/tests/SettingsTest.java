package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.SettingsTestData;
import com.tinsider.e2e.ui.page.settings.SettingsPage;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Regression;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.api.parallel.ResourceAccessMode;
import org.junit.jupiter.api.parallel.ResourceLock;
import org.junit.jupiter.params.ParameterizedTest;

/**
 * Settings are stored by the backend and shared by every browser, so these tests change a setting,
 * check it survives a reload, and put it back. They hold the {@code app-settings} lock so no other
 * test class runs while a setting is changed.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
@Epic("Web")
@Feature("Settings Tests")
@ResourceLock(value = "app-settings", mode = ResourceAccessMode.READ_WRITE)
public class SettingsTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/settings.csv";

    private SettingsPage settingsPage;

    @Override
    protected void init() {
        settingsPage = createInstance(SettingsPage::new);
    }

    void openSettings() {
        dashboardPage.open();
        settingsPage.open();

        assertThat(settingsPage.getModal()).isVisible();
    }

    void reloadAndOpenSettings() {
        page.reload();
        dashboardPage.waitForAppReady();
        settingsPage.open();

        assertThat(settingsPage.getModal()).isVisible();
    }

    @Regression
    @ParameterizedTest
    @Story("Open and close the settings dialog")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = SettingsTestData.class)
    void testOpenAndCloseSettings(SettingsTestData testData) {
        openSettings();

        assertThat(settingsPage.getThemeSelect()).isVisible();
        assertThat(settingsPage.getGradientCheckbox()).isVisible();
        assertThat(settingsPage.getAutoEnterCheckbox()).isVisible();

        settingsPage.close();

        assertThat(settingsPage.getModal()).isHidden();
    }

    @Regression
    @ParameterizedTest
    @Story("Theme gradient is saved")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = SettingsTestData.class)
    void testThemeGradientIsSaved(SettingsTestData testData) {
        openSettings();
        boolean original = settingsPage.getGradientCheckbox().isChecked();

        try {
            settingsPage.getGradientCheckbox().setChecked(!original);
            settingsPage.close();

            reloadAndOpenSettings();

            if (original) {
                assertThat(settingsPage.getGradientCheckbox()).not().isChecked();
            } else {
                assertThat(settingsPage.getGradientCheckbox()).isChecked();
            }
        } finally {
            settingsPage.getGradientCheckbox().setChecked(original);
        }
    }

    @Regression
    @ParameterizedTest
    @Story("Auto-enter snippet is saved")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = SettingsTestData.class)
    void testAutoEnterSnippetIsSaved(SettingsTestData testData) {
        openSettings();
        boolean original = settingsPage.getAutoEnterCheckbox().isChecked();

        try {
            settingsPage.getAutoEnterCheckbox().setChecked(!original);
            settingsPage.close();

            reloadAndOpenSettings();

            if (original) {
                assertThat(settingsPage.getAutoEnterCheckbox()).not().isChecked();
            } else {
                assertThat(settingsPage.getAutoEnterCheckbox()).isChecked();
            }
        } finally {
            settingsPage.getAutoEnterCheckbox().setChecked(original);
        }
    }

    @Regression
    @ParameterizedTest
    @Story("Theme is saved")
    @TestDataSource(id = "TC-4", files = CSV_PATH, targetType = SettingsTestData.class)
    void testThemeIsSaved(SettingsTestData testData) {
        openSettings();
        String original = settingsPage.getSelectedTheme().innerText().trim();

        try {
            settingsPage.selectTheme(testData.getThemeName());

            assertThat(settingsPage.getSelectedTheme()).hasText(testData.getThemeName());

            settingsPage.close();
            reloadAndOpenSettings();

            assertThat(settingsPage.getSelectedTheme()).hasText(testData.getThemeName());
        } finally {
            settingsPage.selectTheme(original);
        }
    }
}
