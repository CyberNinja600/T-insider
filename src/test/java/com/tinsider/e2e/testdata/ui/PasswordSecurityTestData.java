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
@ToString(callSuper = true, exclude = {"password", "wrongPassword"})
public class PasswordSecurityTestData extends BaseTestData {

    @Parsed(field = "Host Name", defaultNullRead = "")
    private String hostName;

    @Parsed(field = "Host Address", defaultNullRead = "")
    private String hostAddress;

    @Parsed(field = "Port", defaultNullRead = "")
    private String port;

    @Parsed(field = "Username", defaultNullRead = "")
    private String username;

    @Parsed(field = "Password", defaultNullRead = "")
    private String password;

    @Parsed(field = "Wrong Password", defaultNullRead = "")
    private String wrongPassword;
}
