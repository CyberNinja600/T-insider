package com.tinsider;

import com.tinsider.model.HighlightPackage;
import com.tinsider.model.HostProfile;
import com.tinsider.model.Snippet;
import com.tinsider.model.SnippetPackage;
import com.tinsider.model.WordHighlight;
import com.tinsider.storage.StorageManager;
import com.tinsider.terminal.TerminalManager;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

public class BackendServerTest {

    @Test
    public void testShellDetection() {
        TerminalManager tm = TerminalManager.getInstance();
        List<Map<String, String>> shells = tm.detectAvailableShells();
        assertNotNull(shells);
        assertFalse(shells.isEmpty(), "At least one system shell should be detected");
    }

    @Test
    public void testHostStoragePersistence() {
        String testId = UUID.randomUUID().toString();
        HostProfile testHost = new HostProfile();
        testHost.setId(testId);
        testHost.setName("Test Host");
        testHost.setIp("127.0.0.1");
        testHost.setPort(22);
        testHost.setUsername("testuser");

        List<HostProfile> hosts = StorageManager.loadHosts();
        hosts.add(testHost);
        StorageManager.saveHosts(hosts);

        List<HostProfile> reloaded = StorageManager.loadHosts();
        assertTrue(reloaded.stream().anyMatch(h -> testId.equals(h.getId())));

        // Clean up
        reloaded.removeIf(h -> testId.equals(h.getId()));
        StorageManager.saveHosts(reloaded);
    }

    @Test
    public void testSnippetStoragePersistence() {
        String testId = UUID.randomUUID().toString();
        Snippet snippet = new Snippet();
        snippet.setId(testId);
        snippet.setTitle("Test Echo");
        snippet.setCode("echo hello world");

        List<Snippet> list = StorageManager.loadSnippets();
        list.add(snippet);
        StorageManager.saveSnippets(list);

        List<Snippet> reloaded = StorageManager.loadSnippets();
        assertTrue(reloaded.stream().anyMatch(s -> testId.equals(s.getId())));

        // Clean up
        reloaded.removeIf(s -> testId.equals(s.getId()));
        StorageManager.saveSnippets(reloaded);
    }

    @Test
    public void testLoadExistingConfigFiles() {
        // Verifies StorageManager reads all configuration files without error (config/ is user data and may be empty)
        List<HostProfile> hosts = StorageManager.loadHosts();
        assertNotNull(hosts, "Hosts should not be null");

        List<Snippet> snippets = StorageManager.loadSnippets();
        assertNotNull(snippets, "Snippets should not be null");

        List<SnippetPackage> packages = StorageManager.loadPackages();
        assertNotNull(packages, "Packages should not be null");

        Map<String, String> settings = StorageManager.loadSettings();
        assertNotNull(settings, "Settings should not be null");

        List<HighlightPackage> highlightPackages = StorageManager.loadHighlightPackages();
        assertNotNull(highlightPackages, "Highlight packages should not be null");

        List<WordHighlight> highlights = StorageManager.loadHighlights();
        assertNotNull(highlights, "Highlights should not be null");
    }

    @Test
    public void testLoadAllThemes() {
        List<com.tinsider.config.TerminalTheme> themes = com.tinsider.config.ThemeManager.loadAllThemes();
        assertNotNull(themes, "Themes list should not be null");
        assertTrue(themes.size() > 1, "Should load themes from themes/ directory");
        assertTrue(themes.stream().anyMatch(t -> t.getName().toLowerCase().contains("forest")),
                "Should include forest theme");
    }

    @Test
    public void testHighlightStoragePersistence() {
        String testId = UUID.randomUUID().toString();
        WordHighlight h = new WordHighlight();
        h.setId(testId);
        h.setName("Test Alert");
        h.setWord("FATAL_ERROR");
        h.setColorHex("#FF0000");

        List<WordHighlight> list = StorageManager.loadHighlights();
        list.add(h);
        StorageManager.saveHighlights(list);

        List<WordHighlight> reloaded = StorageManager.loadHighlights();
        assertTrue(reloaded.stream().anyMatch(item -> testId.equals(item.getId())));

        // Clean up
        reloaded.removeIf(item -> testId.equals(item.getId()));
        StorageManager.saveHighlights(reloaded);
    }
}
