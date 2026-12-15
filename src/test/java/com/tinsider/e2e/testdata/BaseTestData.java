package com.tinsider.e2e.testdata;

import com.univocity.parsers.annotations.Parsed;

import lombok.Getter;
import lombok.ToString;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
@Getter
@ToString
public class BaseTestData {

    @Parsed(field = "Test Case ID", defaultNullRead = "")
    private String testCaseId;

    @Parsed(field = "Test Case Description", defaultNullRead = "")
    private String testCaseDescription;

    @Parsed(field = "Error Message", defaultNullRead = "")
    private String errorMessage;

    @Parsed(field = "Expected Message", defaultNullRead = "")
    private String expectedMessage;
}
