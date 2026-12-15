package com.tinsider.e2e.util.provider;

import com.tinsider.e2e.testdata.BaseTestData;

import org.junit.jupiter.params.provider.ArgumentsSource;

import java.lang.annotation.*;

/**
 * @author tahanima
 * @since 03/08/2026
 */
@Documented
@Target({ElementType.METHOD, ElementType.ANNOTATION_TYPE})
@Retention(RetentionPolicy.RUNTIME)
@ArgumentsSource(TestArgumentsProvider.class)
public @interface TestDataSource {

    String id();

    String[] files();

    Class<? extends BaseTestData> targetType();
}
