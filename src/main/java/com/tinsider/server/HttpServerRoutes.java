package com.tinsider.server;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.tinsider.model.*;
import com.tinsider.storage.StorageManager;
import com.tinsider.terminal.TerminalManager;
import com.tinsider.terminal.TerminalSession;
import io.javalin.Javalin;

import java.io.File;
import java.util.*;
import java.util.stream.Collectors;

public class HttpServerRoutes {
    private static final Gson gson = new GsonBuilder().setPrettyPrinting().create();

    public static void register(Javalin app) {
        // Status & Health
        app.get("/api/status", ctx -> {
            Map<String, Object> status = new HashMap<>();
            status.put("status", "ok");
            status.put("version", "1.0-SNAPSHOT");
            status.put("os", System.getProperty("os.name"));
            status.put("activeSessions", TerminalManager.getInstance().getAllSessions().size());
            ctx.result(gson.toJson(status)).contentType("application/json");
        });

        // Shells
        app.get("/api/shells", ctx -> {
            ctx.result(gson.toJson(TerminalManager.getInstance().detectAvailableShells())).contentType("application/json");
        });

        // Active Sessions
        app.get("/api/sessions", ctx -> {
            List<Map<String, Object>> sessions = TerminalManager.getInstance().getAllSessions().stream().map(s -> {
                Map<String, Object> map = new HashMap<>();
                map.put("id", s.getSessionId());
                map.put("title", s.getTitle());
                map.put("type", s.getType());
                map.put("alive", s.isAlive());
                return map;
            }).collect(Collectors.toList());
            ctx.result(gson.toJson(sessions)).contentType("application/json");
        });

        app.delete("/api/sessions/{id}", ctx -> {
            String id = ctx.pathParam("id");
            TerminalManager.getInstance().closeSession(id);
            ctx.result(gson.toJson(Map.of("success", true, "id", id))).contentType("application/json");
        });

        // Hosts CRUD
        app.get("/api/hosts", ctx -> {
            ctx.result(gson.toJson(StorageManager.loadHosts())).contentType("application/json");
        });

        app.post("/api/hosts", ctx -> {
            HostProfile host = gson.fromJson(ctx.body(), HostProfile.class);
            if (host.getId() == null || host.getId().trim().isEmpty()) {
                host.setId(UUID.randomUUID().toString());
            }
            List<HostProfile> hosts = new ArrayList<>(StorageManager.loadHosts());
            hosts.removeIf(h -> h.getId() != null && h.getId().equals(host.getId()));
            hosts.add(host);
            StorageManager.saveHosts(hosts);
            ctx.result(gson.toJson(host)).contentType("application/json");
        });

        app.delete("/api/hosts/{id}", ctx -> {
            String id = ctx.pathParam("id");
            List<HostProfile> hosts = new ArrayList<>(StorageManager.loadHosts());
            boolean removed = hosts.removeIf(h -> h.getId() != null && h.getId().equals(id));
            if (removed) {
                StorageManager.saveHosts(hosts);
            }
            ctx.result(gson.toJson(Map.of("success", removed, "id", id))).contentType("application/json");
        });

        // Snippets CRUD
        app.get("/api/snippets", ctx -> {
            ctx.result(gson.toJson(StorageManager.loadSnippets())).contentType("application/json");
        });

        app.post("/api/snippets", ctx -> {
            Snippet snippet = gson.fromJson(ctx.body(), Snippet.class);
            if (snippet.getId() == null || snippet.getId().trim().isEmpty()) {
                snippet.setId(UUID.randomUUID().toString());
            }
            List<Snippet> list = new ArrayList<>(StorageManager.loadSnippets());
            list.removeIf(s -> s.getId() != null && s.getId().equals(snippet.getId()));
            list.add(snippet);
            StorageManager.saveSnippets(list);
            ctx.result(gson.toJson(snippet)).contentType("application/json");
        });

        app.delete("/api/snippets/{id}", ctx -> {
            String id = ctx.pathParam("id");
            List<Snippet> list = new ArrayList<>(StorageManager.loadSnippets());
            boolean removed = list.removeIf(s -> s.getId() != null && s.getId().equals(id));
            if (removed) {
                StorageManager.saveSnippets(list);
            }
            ctx.result(gson.toJson(Map.of("success", removed, "id", id))).contentType("application/json");
        });

        // Snippet Packages CRUD
        app.get("/api/packages", ctx -> {
            ctx.result(gson.toJson(StorageManager.loadPackages())).contentType("application/json");
        });

        app.post("/api/packages", ctx -> {
            SnippetPackage pkg = gson.fromJson(ctx.body(), SnippetPackage.class);
            if (pkg.getId() == null || pkg.getId().trim().isEmpty()) {
                pkg.setId(UUID.randomUUID().toString());
            }
            List<SnippetPackage> list = new ArrayList<>(StorageManager.loadPackages());
            list.removeIf(p -> p.getId() != null && p.getId().equals(pkg.getId()));
            list.add(pkg);
            StorageManager.savePackages(list);
            ctx.result(gson.toJson(pkg)).contentType("application/json");
        });

        app.delete("/api/packages/{id}", ctx -> {
            String id = ctx.pathParam("id");
            List<SnippetPackage> list = new ArrayList<>(StorageManager.loadPackages());
            boolean removed = list.removeIf(p -> p.getId() != null && p.getId().equals(id));
            if (removed) {
                StorageManager.savePackages(list);
            }
            ctx.result(gson.toJson(Map.of("success", removed, "id", id))).contentType("application/json");
        });

        // Word Highlights CRUD
        app.get("/api/highlights", ctx -> {
            ctx.result(gson.toJson(StorageManager.loadHighlights())).contentType("application/json");
        });

        app.post("/api/highlights", ctx -> {
            WordHighlight highlight = gson.fromJson(ctx.body(), WordHighlight.class);
            if (highlight.getId() == null || highlight.getId().trim().isEmpty()) {
                highlight.setId(UUID.randomUUID().toString());
            }
            List<WordHighlight> list = new ArrayList<>(StorageManager.loadHighlights());
            list.removeIf(h -> h.getId() != null && h.getId().equals(highlight.getId()));
            list.add(highlight);
            StorageManager.saveHighlights(list);
            ctx.result(gson.toJson(highlight)).contentType("application/json");
        });

        app.delete("/api/highlights/{id}", ctx -> {
            String id = ctx.pathParam("id");
            List<WordHighlight> list = new ArrayList<>(StorageManager.loadHighlights());
            boolean removed = list.removeIf(h -> h.getId() != null && h.getId().equals(id));
            if (removed) {
                StorageManager.saveHighlights(list);
            }
            ctx.result(gson.toJson(Map.of("success", removed, "id", id))).contentType("application/json");
        });

        // Highlight Packages CRUD
        app.get("/api/highlight-packages", ctx -> {
            ctx.result(gson.toJson(StorageManager.loadHighlightPackages())).contentType("application/json");
        });

        app.post("/api/highlight-packages", ctx -> {
            HighlightPackage pkg = gson.fromJson(ctx.body(), HighlightPackage.class);
            if (pkg.getId() == null || pkg.getId().trim().isEmpty()) {
                pkg.setId(UUID.randomUUID().toString());
            }
            List<HighlightPackage> list = new ArrayList<>(StorageManager.loadHighlightPackages());
            list.removeIf(p -> p.getId() != null && p.getId().equals(pkg.getId()));
            list.add(pkg);
            StorageManager.saveHighlightPackages(list);
            ctx.result(gson.toJson(pkg)).contentType("application/json");
        });

        app.delete("/api/highlight-packages/{id}", ctx -> {
            String id = ctx.pathParam("id");
            List<HighlightPackage> list = new ArrayList<>(StorageManager.loadHighlightPackages());
            boolean removed = list.removeIf(p -> p.getId() != null && p.getId().equals(id));
            if (removed) {
                StorageManager.saveHighlightPackages(list);
            }
            ctx.result(gson.toJson(Map.of("success", removed, "id", id))).contentType("application/json");
        });

        // Themes
        app.get("/api/themes", ctx -> {
            List<Map<String, Object>> themes = com.tinsider.config.ThemeManager.loadAllThemes().stream()
                    .map(com.tinsider.config.ThemeManager::toMap)
                    .collect(Collectors.toList());
            ctx.result(gson.toJson(themes)).contentType("application/json");
        });

        // Settings
        app.get("/api/settings", ctx -> {
            ctx.result(gson.toJson(StorageManager.loadSettings())).contentType("application/json");
        });

        app.post("/api/settings", ctx -> {
            Map<String, String> settings = gson.fromJson(ctx.body(), Map.class);
            StorageManager.saveSettings(settings);
            ctx.result(gson.toJson(settings)).contentType("application/json");
        });
    }
}
