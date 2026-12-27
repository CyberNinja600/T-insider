package com.tinsider.e2e.tests;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.tinsider.e2e.BaseUiTest;
import com.tinsider.e2e.testdata.ui.ModalBehaviorTestData;
import com.tinsider.e2e.ui.page.accesspoint.AccessPointsPage;
import com.tinsider.e2e.ui.page.accesspoint.HostFormPage;
import com.tinsider.e2e.ui.page.settings.SettingsPage;
import com.tinsider.e2e.ui.page.snippet.PackageFormPage;
import com.tinsider.e2e.ui.page.snippet.SnippetsPage;
import com.tinsider.e2e.util.provider.TestDataSource;
import com.tinsider.e2e.util.tag.Regression;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;

import org.junit.jupiter.params.ParameterizedTest;

/**
 * A dialog must never close because of a stray mouse action: selecting the text of a field by
 * dragging and releasing the mouse outside, or clicking the backdrop, keeps it open (the backdrop
 * click makes it bounce). Only its own buttons close it.
 *
 * @author khan.shams
 * @since 12/17/2026
 */
@Epic("Web")
@Feature("Modal Behavior Tests")
public class ModalBehaviorTest extends BaseUiTest {

    private static final String CSV_PATH = "/ui/modal_behavior.csv";

    private SnippetsPage snippetsPage;
    private PackageFormPage packageFormPage;
    private AccessPointsPage accessPointsPage;
    private HostFormPage hostFormPage;
    private SettingsPage settingsPage;

    @Override
    protected void init() {
        snippetsPage = createInstance(SnippetsPage::new);
        packageFormPage = createInstance(PackageFormPage::new);
        accessPointsPage = createInstance(AccessPointsPage::new);
        hostFormPage = createInstance(HostFormPage::new);
        settingsPage = createInstance(SettingsPage::new);
    }

    void openPackageForm(String packageName) {
        snippetsPage.open();
        snippetsPage.getNavRailComponent().openSnippets();
        snippetsPage.getButtonComponent().clickOnAddPackage();

        assertThat(packageFormPage.getModal()).isVisible();

        packageFormPage.typePackageName(packageName);
    }

    void openHostForm(String hostAddress) {
        accessPointsPage.open();
        accessPointsPage.getNavRailComponent().openAccessPoints();
        accessPointsPage.getButtonComponent().clickOnAdd();

        assertThat(hostFormPage.getNewHostModal()).isVisible();

        hostFormPage.typeHostAddress(hostAddress);
    }

    @Regression
    @ParameterizedTest
    @Story("Dragging text out of a dialog does not close it")
    @TestDataSource(id = "TC-1", files = CSV_PATH, targetType = ModalBehaviorTestData.class)
    void testDragSelectReleasedOutsideKeepsDialogOpen(ModalBehaviorTestData testData) {
        openPackageForm(testData.getPackageName());

        packageFormPage
                .getModalComponent()
                .dragSelectAndReleaseOutside(
                        packageFormPage
                                .getModalComponent()
                                .getInput(packageFormPage.getModal(), "Package Name *"));

        assertThat(packageFormPage.getModal()).isVisible();
        assertThat(
                        packageFormPage
                                .getModalComponent()
                                .getInput(packageFormPage.getModal(), "Package Name *"))
                .hasValue(testData.getPackageName());

        // the same on a dialog with several fields
        openHostForm(testData.getHostAddress());

        hostFormPage.getModalComponent().dragSelectAndReleaseOutside(hostFormPage.getHostAddressField());

        assertThat(hostFormPage.getNewHostModal()).isVisible();
        assertThat(hostFormPage.getHostAddressField()).hasValue(testData.getHostAddress());
    }

    @Regression
    @ParameterizedTest
    @Story("Clicking outside a dialog does not close it")
    @TestDataSource(id = "TC-2", files = CSV_PATH, targetType = ModalBehaviorTestData.class)
    void testClickOutsideKeepsDialogOpenAndBounces(ModalBehaviorTestData testData) {
        openPackageForm(testData.getPackageName());

        packageFormPage.getModalComponent().clickOutside();

        assertTrue(packageFormPage.getModalComponent().isBouncing(), "the dialog gives feedback");

        packageFormPage.getModalComponent().waitForCloseAnimation();

        assertThat(packageFormPage.getModal()).isVisible();
        assertThat(
                        packageFormPage
                                .getModalComponent()
                                .getInput(packageFormPage.getModal(), "Package Name *"))
                .hasValue(testData.getPackageName());

        packageFormPage.cancel();

        // settings dialog: same rule
        settingsPage.open();
        settingsPage.getModalComponent().clickOutside();
        settingsPage.getModalComponent().waitForCloseAnimation();

        assertThat(settingsPage.getModal()).isVisible();

        settingsPage.close();

        assertThat(settingsPage.getModal()).isHidden();
    }

    @Regression
    @ParameterizedTest
    @Story("Cancel still closes the dialog")
    @TestDataSource(id = "TC-3", files = CSV_PATH, targetType = ModalBehaviorTestData.class)
    void testCancelStillClosesDialog(ModalBehaviorTestData testData) {
        openPackageForm(testData.getPackageName());

        packageFormPage.cancel();

        assertThat(packageFormPage.getModal()).isHidden();
    }
}
