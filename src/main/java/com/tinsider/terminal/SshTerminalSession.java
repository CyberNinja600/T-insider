package com.tinsider.terminal;

import com.tinsider.util.ActivityLogger;
import org.apache.sshd.client.SshClient;
import org.apache.sshd.client.channel.ChannelShell;
import org.apache.sshd.client.session.ClientSession;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Consumer;

public class SshTerminalSession implements TerminalSession {
    private final String sessionId;
    private final String title;
    private final SshClient client;
    private final ClientSession session;
    private final ChannelShell channel;
    private final InputStream inputStream;
    private final OutputStream outputStream;
    private final AtomicBoolean closed = new AtomicBoolean(false);
    private volatile Consumer<byte[]> outputHandler;
    private volatile Runnable closeHandler;
    private final Thread readThread;

    public SshTerminalSession(String sessionId, String title, SshClient client, ClientSession session, ChannelShell channel) {
        this.sessionId = sessionId;
        this.title = title;
        this.client = client;
        this.session = session;
        this.channel = channel;
        this.inputStream = channel.getInvertedOut();
        this.outputStream = channel.getInvertedIn();

        this.readThread = new Thread(this::readLoop, "ssh-reader-" + sessionId);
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
        return "ssh";
    }

    @Override
    public boolean isAlive() {
        return !closed.get() && channel != null && channel.isOpen();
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
            channel.sendWindowChange(safeCols, safeRows);
        } catch (Exception e) {
            ActivityLogger.logSystemEvent("SSH_RESIZE_ERROR", "Failed to resize SSH terminal: " + e.getMessage());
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
            ActivityLogger.logTerminalChange(title, "CLOSE", "SSH terminal session closed: " + sessionId);
            try {
                if (channel != null) channel.close(true);
            } catch (Exception ignored) {}

            try {
                if (session != null) session.close(true);
            } catch (Exception ignored) {}

            try {
                if (client != null) client.stop();
            } catch (Exception ignored) {}

            Runnable onCl = this.closeHandler;
            if (onCl != null) {
                onCl.run();
            }
        }
    }
}
