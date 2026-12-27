package com.tinsider.e2e.testdata.ui;

import com.univocity.parsers.annotations.Parsed;

import com.tinsider.e2e.testdata.BaseTestData;

import lombok.Getter;
import lombok.ToString;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
@Getter
@ToString(callSuper = true)
public class SnippetValidationTestData extends BaseTestData {

    @Parsed(field = "Package Name", defaultNullRead = "")
    private String packageName;

    @Parsed(field = "Package Name Error", defaultNullRead = "")
    private String packageNameError;

    @Parsed(field = "Snippet Name", defaultNullRead = "")
    private String snippetName;

    @Parsed(field = "Snippet Command", defaultNullRead = "")
    private String snippetCommand;

    @Parsed(field = "Snippet Name Error", defaultNullRead = "")
    private String snippetNameError;

    @Parsed(field = "Snippet Command Error", defaultNullRead = "")
    private String snippetCommandError;

    @Parsed(field = "Corrected Value", defaultNullRead = "")
    private String correctedValue;
}
