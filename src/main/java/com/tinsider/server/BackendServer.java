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

        app.start(port);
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
