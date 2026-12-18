package com.tinsider.e2e.testdata.ui;

import com.univocity.parsers.annotations.Parsed;

import com.tinsider.e2e.testdata.BaseTestData;

import lombok.Getter;
import lombok.ToString;

/**
 * @author khan.shams
 * @since 12/17/2026
 */
@Getter
@ToString(callSuper = true)
public class ModalBehaviorTestData extends BaseTestData {

    @Parsed(field = "Package Name", defaultNullRead = "")
    private String packageName;

    @Parsed(field = "Host Address", defaultNullRead = "")
    private String hostAddress;
}
