package com.tinsider.terminal;

import com.pty4j.PtyProcess;
import com.pty4j.WinSize;
import com.tinsider.util.ActivityLogger;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Consumer;

public class PtyTerminalSession implements TerminalSession {
    private final String sessionId;
    private final String title;
    private final PtyProcess process;
    private final InputStream inputStream;
    private final OutputStream outputStream;
    private final AtomicBoolean closed = new AtomicBoolean(false);
    private volatile Consumer<byte[]> outputHandler;
    private volatile Runnable closeHandler;
    private final Thread readThread;

    public PtyTerminalSession(String sessionId, String title, PtyProcess process) {
        this.sessionId = sessionId;
        this.title = title;
        this.process = process;
        this.inputStream = process.getInputStream();
        this.outputStream = process.getOutputStream();

        this.readThread = new Thread(this::readLoop, "pty-reader-" + sessionId);
        this.readThread.setDaemon(true);
        this.readThread.start();
    }

    private void readLoop() {
        byte[] buffer = new byte[8192];
        try {
            int read;
            while (!closed.get() && (read = inputStream.read(buffer)) != -1) {
                if (read > 0) {
                    byte[] chunk = new byte[read];
                    System.arraycopy(buffer, 0, chunk, 0, read);
                    Consumer<byte[]> handler = this.outputHandler;
                    if (handler != null) {
                        handler.accept(chunk);
                    }
                }
            }
        } catch (IOException ignored) {
            // Stream closed
        } finally {
            close();
        }
    }

    @Override
    public String getSessionId() {
        return sessionId;
    }

    @Override
    public String getTitle() {
        return title;
    }

    @Override
    public String getType() {
        return "local";
    }

    @Override
    public boolean isAlive() {
        return !closed.get() && process.isAlive();
    }

    @Override
    public void write(byte[] bytes) throws IOException {
        if (closed.get()) return;
        outputStream.write(bytes);
        outputStream.flush();
    }

    @Override
    public void write(String data) throws IOException {
        if (data != null) {
            write(data.getBytes(StandardCharsets.UTF_8));
        }
    }

    @Override
    public void resize(int cols, int rows) {
        if (closed.get()) return;
        try {
            int safeCols = Math.max(1, cols);
            int safeRows = Math.max(1, rows);
            process.setWinSize(new WinSize(safeCols, safeRows));
        } catch (Exception e) {
            ActivityLogger.logSystemEvent("PTY_RESIZE_ERROR", "Failed to resize PTY: " + e.getMessage());
        }
    }

    @Override
    public void setOutputHandler(Consumer<byte[]> handler) {
        this.outputHandler = handler;
    }

    @Override
    public void setCloseHandler(Runnable onClose) {
        this.closeHandler = onClose;
    }

    @Override
    public void close() {
        if (closed.compareAndSet(false, true)) {
            ActivityLogger.logTerminalChange(title, "CLOSE", "PTY terminal session closed: " + sessionId);
            try {
                process.destroy();
            } catch (Exception ignored) {}

            try {
                inputStream.close();
            } catch (Exception ignored) {}

            try {
                outputStream.close();
            } catch (Exception ignored) {}

            Runnable onCl = this.closeHandler;
            if (onCl != null) {
                onCl.run();
            }
        }
    }
}
