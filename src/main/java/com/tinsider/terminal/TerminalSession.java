package com.tinsider.terminal;

import java.io.Closeable;
import java.io.IOException;
import java.util.function.Consumer;

/**
 * Common abstraction for active terminal sessions (local PTY or remote SSH),
 * completely decoupled from any UI framework.
 */
public interface TerminalSession extends Closeable {
    String getSessionId();
    String getTitle();
    String getType(); // "local" or "ssh"
    boolean isAlive();
    void write(byte[] bytes) throws IOException;
    void write(String data) throws IOException;
    void resize(int cols, int rows);
    void setOutputHandler(Consumer<byte[]> handler);
    void setCloseHandler(Runnable onClose);
    @Override
    void close();
}
