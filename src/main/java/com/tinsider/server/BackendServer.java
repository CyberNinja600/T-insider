package com.tinsider.server;

import com.tinsider.util.ActivityLogger;
import io.javalin.Javalin;
import io.javalin.http.staticfiles.Location;

import java.io.File;
import java.nio.file.Files;

public class BackendServer {
    private static Javalin app;
    private static int serverPort = 8765;

    public static synchronized Javalin start(int port) {
        if (app != null) {
            return app;
        }

        serverPort = port;
        app = Javalin.create(config -> {
            // Enable CORS across all origins for Vite dev server and Chromium client
            config.bundledPlugins.enableCors(cors -> {
                cors.addRule(it -> it.anyHost());
            });

            // Keep terminal WebSockets open while idle (default Jetty idle timeout would kill quiet terminals)
            config.jetty.modifyWebSocketServletFactory(factory -> factory.setIdleTimeout(java.time.Duration.ofHours(12)));

            // Serve built frontend if available
            File distDir = new File("frontend/dist");
            if (distDir.exists() && distDir.isDirectory()) {
                config.staticFiles.add("frontend/dist", Location.EXTERNAL);
            } else {
                try {
                    config.staticFiles.add("/web", Location.CLASSPATH);
                } catch (Exception ignored) {}
            }
        });

        // Register WebSocket Terminal bridge
        app.ws("/ws/terminal/{sessionId}", WebSocketTerminalHandler::configure);

        // Register REST API routes
        HttpServerRoutes.register(app);

        // Serve Codicon font directly
        app.get("/codicon.ttf", ctx -> {
            File fontFile = new File("frontend/public/codicon.ttf");
            if (fontFile.exists()) {
                ctx.contentType("font/ttf");
                ctx.result(Files.readAllBytes(fontFile.toPath()));
                return;
            }
            try (var is = BackendServer.class.getResourceAsStream("/icons/codicon.ttf")) {
                if (is != null) {
                    ctx.contentType("font/ttf");
                    ctx.result(is.readAllBytes());
                }
            }
        });

        // Single Page App routing fallback: serve index.html for non-API 404s
        app.error(404, ctx -> {
            if (!ctx.path().startsWith("/api") && !ctx.path().startsWith("/ws")) {
                File indexHtml = new File("frontend/dist/index.html");
                if (indexHtml.exists()) {
                    ctx.contentType("text/html");
                    ctx.result(Files.readString(indexHtml.toPath()));
                }
            }
        });

        // Lets the desktop app stop this backend when its window is closed (the launcher starts the backend
        // as a separate process, so Electron cannot simply kill a child). Local requests only.
        app.post("/api/shutdown", ctx -> {
            String ip = ctx.ip();
            boolean loopback = "127.0.0.1".equals(ip) || "::1".equals(ip) || "0:0:0:0:0:0:0:1".equals(ip);
            if (!loopback || !"1".equals(ctx.header("X-TInsider-Shutdown"))) {
                ctx.status(403).result("forbidden");
                return;
            }
            ctx.result("shutting down");
            Thread exitThread = new Thread(() -> {
                try { Thread.sleep(300); } catch (InterruptedException ignored) {}
                System.exit(0);
            }, "tinsider-shutdown");
            exitThread.start();
        });

        // Loopback only: the backend exposes local shells, so it must not listen on the network
        // (this also avoids the Windows Firewall "allow network access" prompt).
        app.start("127.0.0.1", port);
        System.out.println("[T-INSIDER-BACKEND-READY] http://localhost:" + port);
        ActivityLogger.logSystemEvent("SERVER_START", "Headless backend started on port " + port);

        return app;
    }

    public static synchronized void stop() {
        if (app != null) {
            try {
                app.stop();
            } catch (Exception ignored) {}
            app = null;
            ActivityLogger.logSystemEvent("SERVER_STOP", "Headless backend stopped");
        }
    }

    public static int getPort() {
        return serverPort;
    }
}
