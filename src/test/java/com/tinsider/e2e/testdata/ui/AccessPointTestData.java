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
public class AccessPointTestData extends BaseTestData {

    @Parsed(field = "Host Name", defaultNullRead = "")
    private String hostName;

    @Parsed(field = "Updated Host Name", defaultNullRead = "")
    private String updatedHostName;

    @Parsed(field = "Host Address", defaultNullRead = "")
    private String hostAddress;

    @Parsed(field = "Port", defaultNullRead = "")
    private String port;

    @Parsed(field = "Username", defaultNullRead = "")
    private String username;

    @Parsed(field = "Updated Username", defaultNullRead = "")
    private String updatedUsername;

    @Parsed(field = "Password", defaultNullRead = "")
    private String password;

    @Parsed(field = "Tags", defaultNullRead = "")
    private String tags;

    @Parsed(field = "Unknown Search Text", defaultNullRead = "")
    private String unknownSearchText;
}
