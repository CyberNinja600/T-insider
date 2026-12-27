package com.tinsider.e2e.util.api;

import com.tinsider.e2e.config.ConfigurationManager;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Seeds and cleans test data through the backend REST API, so tests that are not about creating
 * data (terminal mode, sessions) do not have to click through every dialog first.
 *
 * @author khan.shams
 * @since 12/15/2026
 */
public final class AppApiClient {

    private static final Pattern ID = Pattern.compile("\"id\"\\s*:\\s*\"([^\"]+)\"");
    private static final HttpClient CLIENT = HttpClient.newHttpClient();

    private AppApiClient() {}

    private static String baseUrl() {
        return ConfigurationManager.getConfigurationProps().baseUrl();
    }

    private static String post(String path, String json) {
        try {
            HttpRequest request =
                    HttpRequest.newBuilder(URI.create(baseUrl() + path))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(json))
                            .build();
            String body = CLIENT.send(request, HttpResponse.BodyHandlers.ofString()).body();
            Matcher matcher = ID.matcher(body);

            if (!matcher.find()) {
                throw new IllegalStateException("No id in response of " + path + ": " + body);
            }

            return matcher.group(1);
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException("POST " + path + " failed", e);
        }
    }

    private static void delete(String path) {
        try {
            HttpRequest request =
                    HttpRequest.newBuilder(URI.create(baseUrl() + path)).DELETE().build();
            CLIENT.send(request, HttpResponse.BodyHandlers.discarding());
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException("DELETE " + path + " failed", e);
        }
    }

    private static String quote(String value) {
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }

    public static String createSnippetPackage(String name) {
        return post("/api/packages", "{\"name\":" + quote(name) + "}");
    }

    public static String createSnippet(String title, String code, String packageId) {
        return post(
                "/api/snippets",
                "{\"title\":"
                        + quote(title)
                        + ",\"code\":"
                        + quote(code)
                        + ",\"packageId\":"
                        + quote(packageId)
                        + "}");
    }

    public static String createHighlightPackage(String name) {
        return post("/api/highlight-packages", "{\"name\":" + quote(name) + "}");
    }

    public static String createHighlight(
            String name, String word, String colorHex, String packageId) {
        return post(
                "/api/highlights",
                "{\"name\":"
                        + quote(name)
                        + ",\"word\":"
                        + quote(word)
                        + ",\"colorHex\":"
                        + quote(colorHex)
                        + ",\"caseInsensitive\":true,\"regex\":false,\"packageId\":"
                        + quote(packageId)
                        + "}");
    }

    public static String createHost(String name, String ip, int port, String username) {
        return createHost(name, ip, port, username, "x");
    }

    public static String createHost(
            String name, String ip, int port, String username, String password) {
        return post(
                "/api/hosts",
                "{\"name\":"
                        + quote(name)
                        + ",\"ip\":"
                        + quote(ip)
                        + ",\"port\":"
                        + port
                        + ",\"username\":"
                        + quote(username)
                        + ",\"password\":"
                        + quote(password)
                        + "}");
    }

    /** The id of the host with this name, or null. Hosts are listed with the id first, then the name. */
    public static String findHostId(String name) {
        try {
            HttpRequest request =
                    HttpRequest.newBuilder(URI.create(baseUrl() + "/api/hosts")).GET().build();
            String body = CLIENT.send(request, HttpResponse.BodyHandlers.ofString()).body();
            Matcher matcher =
                    Pattern.compile(
                                    "\"id\"\\s*:\\s*\"([^\"]+)\"[^{}]*?\"name\"\\s*:\\s*"
                                            + Pattern.quote(quote(name)))
                            .matcher(body);
            return matcher.find() ? matcher.group(1) : null;
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException("GET /api/hosts failed", e);
        }
    }

    public static void deleteHostByName(String name) {
        String id = findHostId(name);
        if (id != null) deleteHost(id);
    }

    public static void deleteSnippet(String id) {
        delete("/api/snippets/" + id);
    }

    public static void deleteSnippetPackage(String id) {
        delete("/api/packages/" + id);
    }

    public static void deleteHighlight(String id) {
        delete("/api/highlights/" + id);
    }

    public static void deleteHighlightPackage(String id) {
        delete("/api/highlight-packages/" + id);
    }

    public static void deleteHost(String id) {
        delete("/api/hosts/" + id);
    }
}
