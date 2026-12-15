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
public class SnippetPackageTestData extends BaseTestData {

    @Parsed(field = "Package Name", defaultNullRead = "")
    private String packageName;

    @Parsed(field = "Snippet Name", defaultNullRead = "")
    private String snippetName;

    @Parsed(field = "Snippet Command", defaultNullRead = "")
    private String snippetCommand;
}
