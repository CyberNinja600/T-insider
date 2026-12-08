package com.tinsider.terminal;

import com.tinsider.model.HostProfile;

public class ConnectionManager {

    public static TerminalSession openLocalTerminal(String sessionId, String type, int cols, int rows) throws Exception {
        return TerminalManager.getInstance().openLocalSession(sessionId, type, cols, rows);
    }

    public static TerminalSession openSshSession(String sessionId, HostProfile host, int cols, int rows) throws Exception {
        return TerminalManager.getInstance().openSshSession(sessionId, host, cols, rows);
    }

    public static String truncate(String text, int maxLength) {
        if (text == null) return "";
        if (text.length() <= maxLength) return text;
        return text.substring(0, Math.max(0, maxLength - 3)) + "...";
    }
}

