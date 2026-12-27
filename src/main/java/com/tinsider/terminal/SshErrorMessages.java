package com.tinsider.terminal;

import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.concurrent.TimeoutException;

/**
 * Turns SSH failures into short messages for the terminal. The technical reason stays in the
 * activity log; users never see exception names or log levels.
 */
public final class SshErrorMessages {

    public static final String SAVED_PASSWORD_UNREADABLE =
            "The saved password for this host can't be read on this computer. "
                    + "Edit the host and enter the password again.";

    private SshErrorMessages() {}

    public static String describe(Throwable error, String target) {
        for (Throwable t = error; t != null; t = t.getCause()) {
            String text = String.valueOf(t.getMessage()).toLowerCase();

            if (text.contains("authentication") || text.contains("no more authentication methods")) {
                return "Authentication failed. Check the username and password for " + target + ", then try again.";
            }
            if (t instanceof ConnectException
                    || t instanceof UnknownHostException
                    || t instanceof NoRouteToHostException
                    || t instanceof SocketTimeoutException
                    || t instanceof TimeoutException
                    || text.contains("timeout")
                    || text.contains("timed out")
                    || text.contains("connection refused")
                    || text.contains("unresolved")) {
                return "Could not reach " + target + ". Check the address and your network, then try again.";
            }
        }
        return "Could not start the SSH session. Check the connection details and try again.";
    }
}
