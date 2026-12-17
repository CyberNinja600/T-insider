package com.tinsider.server;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.tinsider.model.HostProfile;
import com.tinsider.security.SecretUnavailableException;
import com.tinsider.terminal.SshErrorMessages;
import com.tinsider.storage.StorageManager;
import com.tinsider.terminal.TerminalManager;
import com.tinsider.terminal.TerminalSession;
import com.tinsider.util.ActivityLogger;
import io.javalin.websocket.WsConfig;
import io.javalin.websocket.WsContext;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class WebSocketTerminalHandler {
    private static final Gson gson = new Gson();
    private static final Map<String, WsContext> activeSockets = new ConcurrentHashMap<>();

    public static void configure(WsConfig ws) {
        ws.onConnect(ctx -> {
            String sessionId = ctx.pathParam("sessionId");
            activeSockets.put(sessionId, ctx);
            ActivityLogger.logSystemEvent("WS_CONNECT", "WebSocket client connected for session: " + sessionId);
        });

        ws.onClose(ctx -> {
            String sessionId = ctx.pathParam("sessionId");
            WsContext current = activeSockets.get(sessionId);
            if (current != null && !current.sessionId().equals(ctx.sessionId())) {
                // A stale / secondary socket for this session closed; the live terminal socket is a different one.
                // Do NOT tear the terminal down.
                ActivityLogger.logSystemEvent("WS_DISCONNECT_STALE", "Ignored close of secondary WebSocket for session: " + sessionId);
                return;
            }
            activeSockets.remove(sessionId);
            ActivityLogger.logSystemEvent("WS_DISCONNECT", "WebSocket client disconnected for session: " + sessionId);
            TerminalManager.getInstance().closeSession(sessionId);
        });

        ws.onError(ctx -> {
            String sessionId = ctx.pathParam("sessionId");
            Throwable error = ctx.error();
            ActivityLogger.logSystemEvent("WS_ERROR", "WebSocket error on session " + sessionId + ": " + (error != null ? error.getMessage() : "unknown"));
        });

        ws.onBinaryMessage(ctx -> {
            String sessionId = ctx.pathParam("sessionId");
            TerminalSession session = TerminalManager.getInstance().getSession(sessionId);
            if (session != null && session.isAlive()) {
                try {
                    byte[] bytes = ctx.data();
                    session.write(bytes);
                } catch (IOException e) {
                    ActivityLogger.logSystemEvent("WS_WRITE_ERROR", "Error writing binary data to session " + sessionId + ": " + e.getMessage());
                }
            }
        });

        ws.onMessage(ctx -> {
            String sessionId = ctx.pathParam("sessionId");
            String message = ctx.message();
            if (message == null || message.isEmpty()) return;

            try {
                JsonObject json = JsonParser.parseString(message).getAsJsonObject();
                String action = json.has("action") ? json.get("action").getAsString() : "";

                switch (action) {
                    case "connect" -> handleConnect(sessionId, ctx, json);
                    case "data" -> {
                        TerminalSession session = TerminalManager.getInstance().getSession(sessionId);
                        if (session != null && session.isAlive() && json.has("data")) {
                            session.write(json.get("data").getAsString());
                        }
                    }
                    case "resize" -> {
                        TerminalSession session = TerminalManager.getInstance().getSession(sessionId);
                        if (session != null && session.isAlive()) {
                            int cols = json.has("cols") ? json.get("cols").getAsInt() : 80;
                            int rows = json.has("rows") ? json.get("rows").getAsInt() : 24;
                            session.resize(cols, rows);
                        }
                    }
                    case "ping" -> {
                        JsonObject pong = new JsonObject();
                        pong.addProperty("action", "pong");
                        ctx.send(pong.toString());
                    }
                    case "close" -> {
                        TerminalManager.getInstance().closeSession(sessionId);
                        JsonObject closed = new JsonObject();
                        closed.addProperty("action", "closed");
                        ctx.send(closed.toString());
                    }
                    default -> {
                        // Fallback: If not JSON action, treat directly as raw keystroke data
                        TerminalSession session = TerminalManager.getInstance().getSession(sessionId);
                        if (session != null && session.isAlive()) {
                            session.write(message);
                        }
                    }
                }
            } catch (Exception e) {
                // If not valid JSON, treat as raw text input
                TerminalSession session = TerminalManager.getInstance().getSession(sessionId);
                if (session != null && session.isAlive()) {
                    try {
                        session.write(message);
                    } catch (IOException ignored) {}
                }
            }
        });
    }

    private static void handleConnect(String sessionId, WsContext ctx, JsonObject json) {
        String type = json.has("type") ? json.get("type").getAsString() : "local";
        int cols = json.has("cols") ? json.get("cols").getAsInt() : 80;
        int rows = json.has("rows") ? json.get("rows").getAsInt() : 24;

        new Thread(() -> {
            HostProfile profile = null;
            try {
                TerminalSession session;
                if ("ssh".equalsIgnoreCase(type)) {
                    if (json.has("hostId")) {
                        String hostId = json.get("hostId").getAsString();
                        List<HostProfile> hosts = StorageManager.loadHosts();
                        for (HostProfile h : hosts) {
                            if (hostId.equals(h.getId())) {
                                profile = h;
                                break;
                            }
                        }
                    }

                    if (profile == null && json.has("host")) {
                        // Ad-hoc host configuration
                        profile = new HostProfile();
                        profile.setIp(json.get("host").getAsString());
                        profile.setUsername(json.has("username") ? json.get("username").getAsString() : "root");
                        profile.setPort(json.has("port") ? json.get("port").getAsInt() : 22);
                        if (json.has("password")) profile.setPassword(json.get("password").getAsString());
                        if (json.has("keyPath")) profile.setKeyPath(json.get("keyPath").getAsString());
                        if (json.has("name")) profile.setName(json.get("name").getAsString());
                    }

                    if (profile == null) {
                        sendError(ctx, "Host profile not found");
                        return;
                    }

                    session = TerminalManager.getInstance().openSshSession(sessionId, profile, cols, rows);
                } else {
                    String shell = json.has("shell") ? json.get("shell").getAsString() : "powershell";
                    session = TerminalManager.getInstance().openLocalSession(sessionId, shell, cols, rows);
                }

                session.setOutputHandler(bytes -> {
                    try {
                        if (ctx.session.isOpen()) {
                            ctx.send(ByteBuffer.wrap(bytes));
                        }
                    } catch (Exception ignored) {}
                });

                session.setCloseHandler(() -> {
                    try {
                        if (ctx.session.isOpen()) {
                            JsonObject closed = new JsonObject();
                            closed.addProperty("action", "closed");
                            ctx.send(closed.toString());
                        }
                    } catch (Exception ignored) {}
                });

                JsonObject connected = new JsonObject();
                connected.addProperty("action", "connected");
                connected.addProperty("sessionId", sessionId);
                connected.addProperty("title", session.getTitle());
                connected.addProperty("type", session.getType());
                ctx.send(connected.toString());

            } catch (SecretUnavailableException ex) {
                ActivityLogger.logSystemEvent("SAVED_PASSWORD_UNREADABLE", "Saved password could not be decrypted for session " + sessionId);
                sendError(ctx, SshErrorMessages.SAVED_PASSWORD_UNREADABLE);
            } catch (Exception ex) {
                ActivityLogger.logSystemEvent("TERMINAL_SPAWN_FAILED", "Failed to spawn session " + sessionId + ": " + ex.getMessage());
                if ("ssh".equalsIgnoreCase(type) && profile != null) {
                    String target = (profile.getIp() != null && !profile.getIp().isEmpty() ? profile.getIp() : String.valueOf(profile.getUrl()))
                            + (profile.getPort() > 0 ? ":" + profile.getPort() : "");
                    sendError(ctx, SshErrorMessages.describe(ex, target));
                } else {
                    sendError(ctx, "Could not start the terminal.");
                }
            }
        }, "terminal-spawner-" + sessionId).start();
    }

    private static void sendError(WsContext ctx, String message) {
        try {
            if (ctx.session.isOpen()) {
                JsonObject err = new JsonObject();
                err.addProperty("action", "error");
                err.addProperty("message", message);
                ctx.send(err.toString());
            }
        } catch (Exception ignored) {}
    }
}
