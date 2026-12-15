package com.tinsider.e2e.config;

import org.aeonbits.owner.Config;
import org.aeonbits.owner.Config.LoadPolicy;
import org.aeonbits.owner.Config.Sources;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
@LoadPolicy(Config.LoadType.MERGE)
@Sources({"system:properties", "classpath:config.properties", "classpath:allure.properties"})
public interface ConfigurationProps extends Config {

    @Key("allure.resultsDir")
    String allureResultsDir();

    String baseUrl();

    @Key("pw.browser")
    String pwBrowser();

    @Key("pw.headless")
    boolean pwHeadless();

    @Key("pw.slowMotion")
    int pwSlowMotion();

    @Key("pw.timeout")
    int pwTimeout();

    @Key("test.data.basePath")
    String testDataBasePath();
}
