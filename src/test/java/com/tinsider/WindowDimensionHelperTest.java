package com.tinsider;

import com.tinsider.util.WindowDimensionHelper;
import com.tinsider.util.WindowDimensionHelper.WindowBounds;
import com.tinsider.util.WindowDimensionHelper.WindowDimension;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

public class WindowDimensionHelperTest {

    private static final double EPSILON = 0.05;

    private void assertAspectRatio16by9(WindowDimension dim) {
        double ratio = dim.getWidth() / dim.getHeight();
        double expectedRatio = 16.0 / 9.0;
        assertEquals(expectedRatio, ratio, EPSILON,
                String.format("Expected 16:9 ratio, but was %.4f for dimensions %.0fx%.0f",
                        ratio, dim.getWidth(), dim.getHeight()));
    }

    @Test
    public void test1080pDisplayReturns720p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1920, 1080);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1920, 1040); // 40px taskbar

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1280.0, dim.getWidth());
        assertEquals(720.0, dim.getHeight());
        assertAspectRatio16by9(dim);
        assertTrue(dim.getWidth() <= visualBounds.getWidth());
        assertTrue(dim.getHeight() <= visualBounds.getHeight());
    }

    @Test
    public void test1440pDisplayReturns720p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 2560, 1440);
        WindowBounds visualBounds = new WindowBounds(0, 0, 2560, 1400);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1280.0, dim.getWidth());
        assertEquals(720.0, dim.getHeight());
        assertAspectRatio16by9(dim);
    }

    @Test
    public void test900pDisplayReturns648p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1600, 900);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1600, 860);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1152.0, dim.getWidth());
        assertEquals(648.0, dim.getHeight());
        assertAspectRatio16by9(dim);
        assertTrue(dim.getHeight() < visualBounds.getHeight());
    }

    @Test
    public void test1366x768LaptopDisplayReturns576p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1366, 768);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1366, 728);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1024.0, dim.getWidth());
        assertEquals(576.0, dim.getHeight());
        assertAspectRatio16by9(dim);

        assertTrue(dim.getHeight() < visualBounds.getHeight() - 100,
                "Window height should leave comfortable margin for OS taskbar and title bar");
    }

    @Test
    public void test1080pLaptopAt150PercentScalingReturns576p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1280, 720);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1280, 680);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1024.0, dim.getWidth());
        assertEquals(576.0, dim.getHeight());
        assertAspectRatio16by9(dim);

        assertTrue(dim.getHeight() < visualBounds.getHeight(),
                "Window height must not exceed usable visual bounds on scaled 1080p laptops");
    }

    @Test
    public void test1080pLaptopAt125PercentScalingReturns648p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1536, 864);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1536, 824);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1152.0, dim.getWidth());
        assertEquals(648.0, dim.getHeight());
        assertAspectRatio16by9(dim);
        assertTrue(dim.getHeight() < visualBounds.getHeight());
    }

    @Test
    public void test1280x800DisplayReturns576p() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1280, 800);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1280, 760);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertEquals(1024.0, dim.getWidth());
        assertEquals(576.0, dim.getHeight());
        assertAspectRatio16by9(dim);
    }

    @Test
    public void testSmallDisplaySafetyClamping() {
        WindowBounds screenBounds = new WindowBounds(0, 0, 1024, 600);
        WindowBounds visualBounds = new WindowBounds(0, 0, 1024, 560);

        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(screenBounds, visualBounds);
        assertTrue(dim.getWidth() <= visualBounds.getWidth());
        assertTrue(dim.getHeight() <= visualBounds.getHeight());
        assertAspectRatio16by9(dim);
    }

    @Test
    public void testNullBoundsFallback() {
        WindowDimension dim = WindowDimensionHelper.calculateSceneDimensions(null, null);
        assertEquals(WindowDimensionHelper.DEFAULT_WIDTH, dim.getWidth());
        assertEquals(WindowDimensionHelper.DEFAULT_HEIGHT, dim.getHeight());
    }
}
