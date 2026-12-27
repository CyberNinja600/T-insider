package com.tinsider.server;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.tinsider.model.*;
import com.tinsider.security.SecretUnavailableException;
import com.tinsider.security.SecretVault;
import com.tinsider.storage.StorageManager;
import com.tinsider.terminal.TerminalManager;
import io.javalin.Javalin;

import java.util.*;
import java.util.stream.Collectors;

public class HttpServerRoutes {
    private static final Gson gson = new GsonBuilder().setPrettyPrinting().create();

    private static JsonElement toPublicHost(HostProfile host) {
        JsonObject json = gson.toJsonTree(host).getAsJsonObject();
        String password = host.getPassword();
        json.remove("password");
        json.addProperty("hasPassword", password != null && !password.isEmpty());
        return json;
    }

    /**
     * Custom (drag & drop) package order: items listed in {@code orderedIds} come first, in that order; anything
     * not listed (e.g. created meanwhile) keeps its relative order at the end, so a stale client never drops data.
     */
    private static <T> List<T> reorderById(List<T> items, String[] orderedIds, java.util.function.Function<T, String> idOf) {
        Map<String, T> byId = new LinkedHashMap<>();
        for (T item : items) byId.put(idOf.apply(item), item);
        List<T> ordered = new ArrayList<>();
        if (orderedIds != null) {
            for (String id : orderedIds) {
                T item = byId.remove(id);
                if (item != null) ordered.add(item);
            }
        }
        ordered.addAll(byId.values());
        return ordered;
    }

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

        // Hosts CRUD
        // Passwords never leave the backend: the UI only learns whether one is saved (hasPassword)
        app.get("/api/hosts", ctx -> {
            List<JsonElement> hosts = new ArrayList<>();
            for (HostProfile h : StorageManager.loadHosts()) hosts.add(toPublicHost(h));
            ctx.result(gson.toJson(hosts)).contentType("application/json");
        });

        app.post("/api/hosts", ctx -> {
            JsonObject body = JsonParser.parseString(ctx.body()).getAsJsonObject();
            boolean clearPassword = body.has("clearPassword") && body.get("clearPassword").getAsBoolean();
            body.remove("clearPassword");
            body.remove("hasPassword");

            HostProfile host = gson.fromJson(body, HostProfile.class);
            if (host.getId() == null || host.getId().trim().isEmpty()) {
                host.setId(UUID.randomUUID().toString());
            }
            List<HostProfile> hosts = new ArrayList<>(StorageManager.loadHosts());
            HostProfile existing = null;
            for (HostProfile h : hosts) {
                if (h.getId() != null && h.getId().equals(host.getId())) existing = h;
            }

            String typed = host.getPassword();
            if (clearPassword) {
                host.setPassword(null);
            } else if (typed == null || typed.isEmpty()) {
                // nothing typed: keep the password that is already saved
                host.setPassword(existing != null ? existing.getPassword() : null);
            } else {
                try {
                    host.setPassword(SecretVault.encrypt(typed));
                } catch (SecretUnavailableException e) {
                    // keep it as typed; it is encrypted on the next save or start-up
                    host.setPassword(typed);
                }
            }

            hosts.removeIf(h -> h.getId() != null && h.getId().equals(host.getId()));
            hosts.add(host);
            StorageManager.saveHosts(hosts);
            ctx.result(gson.toJson(toPublicHost(host))).contentType("application/json");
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
            // Update in place (e.g. rename) so the package keeps its position; new packages go last
            int idx = -1;
            for (int i = 0; i < list.size(); i++) {
                if (pkg.getId().equals(list.get(i).getId())) { idx = i; break; }
            }
            if (idx >= 0) list.set(idx, pkg); else list.add(pkg);
            StorageManager.savePackages(list);
            ctx.result(gson.toJson(pkg)).contentType("application/json");
        });

        // Custom package order (body: ordered list of package ids)
        app.post("/api/packages/order", ctx -> {
            String[] ids = gson.fromJson(ctx.body(), String[].class);
            List<SnippetPackage> ordered = reorderById(StorageManager.loadPackages(), ids, SnippetPackage::getId);
            StorageManager.savePackages(ordered);
            ctx.result(gson.toJson(ordered)).contentType("application/json");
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
            // Update in place (e.g. rename) so the package keeps its position; new packages go last
            int idx = -1;
            for (int i = 0; i < list.size(); i++) {
                if (pkg.getId().equals(list.get(i).getId())) { idx = i; break; }
            }
            if (idx >= 0) list.set(idx, pkg); else list.add(pkg);
            StorageManager.saveHighlightPackages(list);
            ctx.result(gson.toJson(pkg)).contentType("application/json");
        });

        // Custom highlight package order (body: ordered ids). The built-in Default package always stays first:
        // it is not stored in the file and loadHighlightPackages() puts it in front.
        app.post("/api/highlight-packages/order", ctx -> {
            String[] ids = gson.fromJson(ctx.body(), String[].class);
            List<HighlightPackage> ordered = reorderById(StorageManager.loadHighlightPackages(), ids, HighlightPackage::getId);
            StorageManager.saveHighlightPackages(ordered);
            ctx.result(gson.toJson(StorageManager.loadHighlightPackages())).contentType("application/json");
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
