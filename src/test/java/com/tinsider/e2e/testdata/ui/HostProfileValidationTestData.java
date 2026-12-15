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
public class HostProfileValidationTestData extends BaseTestData {

    @Parsed(field = "Host Name", defaultNullRead = "")
    private String hostName;

    @Parsed(field = "Host Address", defaultNullRead = "")
    private String hostAddress;

    @Parsed(field = "Port", defaultNullRead = "")
    private String port;

    @Parsed(field = "Username", defaultNullRead = "")
    private String username;

    @Parsed(field = "Corrected Host Address", defaultNullRead = "")
    private String correctedHostAddress;

    @Parsed(field = "Host Address Error", defaultNullRead = "")
    private String hostAddressError;

    @Parsed(field = "Port Error", defaultNullRead = "")
    private String portError;

    @Parsed(field = "Username Error", defaultNullRead = "")
    private String usernameError;
}
