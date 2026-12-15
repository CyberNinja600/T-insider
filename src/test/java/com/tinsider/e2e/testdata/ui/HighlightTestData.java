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
public class HighlightTestData extends BaseTestData {

    @Parsed(field = "Package Name", defaultNullRead = "")
    private String packageName;

    @Parsed(field = "Highlight Name", defaultNullRead = "")
    private String highlightName;

    @Parsed(field = "Pattern", defaultNullRead = "")
    private String pattern;

    @Parsed(field = "Color", defaultNullRead = "")
    private String color;

    @Parsed(field = "Updated Highlight Name", defaultNullRead = "")
    private String updatedHighlightName;

    @Parsed(field = "Updated Pattern", defaultNullRead = "")
    private String updatedPattern;

    @Parsed(field = "Unknown Search Text", defaultNullRead = "")
    private String unknownSearchText;

    @Parsed(field = "Pattern Error", defaultNullRead = "")
    private String patternError;

    @Parsed(field = "Corrected Value", defaultNullRead = "")
    private String correctedValue;
}
