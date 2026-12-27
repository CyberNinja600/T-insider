package com.tinsider.e2e.report;

import static com.github.automatedowl.tools.AllureEnvironmentWriter.allureEnvironmentWriter;
import static com.tinsider.e2e.config.ConfigurationManager.getConfigurationProps;

import com.google.common.collect.ImmutableMap;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public final class AllureManager {

    private AllureManager() {}

    public static void setAllureEnvironmentInfo() {
        allureEnvironmentWriter(
                ImmutableMap.<String, String>builder()
                        .put("Platform", System.getProperty("os.name"))
                        .put("OS Version", System.getProperty("os.version"))
                        .put("Base URL", getConfigurationProps().baseUrl())
                        .build(),
                getConfigurationProps().allureResultsDir());
    }
}
