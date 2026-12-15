package com.tinsider.e2e.util.tag;

import org.junit.jupiter.api.Tag;

import java.lang.annotation.*;

/**
 * @author tahanima
 * @since 05/18/2025
 */
@Documented
@Target({ElementType.TYPE, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
@Tag("regression")
public @interface Regression {}
