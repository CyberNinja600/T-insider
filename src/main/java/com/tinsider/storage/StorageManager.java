package com.tinsider.storage;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.reflect.TypeToken;
import com.tinsider.model.HostProfile;
import com.tinsider.model.Snippet;
import com.tinsider.model.SnippetPackage;
import com.tinsider.model.WordHighlight;
import com.tinsider.model.HighlightPackage;
import com.tinsider.security.SecretUnavailableException;
import com.tinsider.security.SecretVault;
import com.tinsider.util.ActivityLogger;

import java.io.*;
import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class StorageManager {
    private static final Path CONFIG_PATH = resolveConfigDir();
    private static final String CONFIG_DIR = CONFIG_PATH.toString();
    private static final String HOSTS_FILE = CONFIG_PATH.resolve("hosts.json").toString();
    private static final String SNIPPETS_FILE = CONFIG_PATH.resolve("snippets.json").toString();
    private static final String SETTINGS_FILE = CONFIG_PATH.resolve("settings.json").toString();
    private static final String PACKAGES_FILE = CONFIG_PATH.resolve("packages.json").toString();
    private static final String HIGHLIGHT_PACKAGES_FILE = CONFIG_PATH.resolve("highlight_packages.json").toString();
    private static final String HIGHLIGHTS_FILE = CONFIG_PATH.resolve("highlights.json").toString();
    private static final Gson gson = new GsonBuilder().setPrettyPrinting().create();

    public static final String DEFAULT_PACKAGE_ID = "f5e18c03-9b15-4855-b39a-fa8892dad35f";
    private static final HighlightPackage DEFAULT_PACKAGE;
    private static final List<WordHighlight> DEFAULT_HIGHLIGHTS = new ArrayList<>();

    private static Path resolveConfigDir() {
        String env = System.getenv("TINSIDER_CONFIG_DIR");
        if (env != null && !env.isEmpty()) {
            Path p = Paths.get(env);
            if (Files.exists(p)) return p.toAbsolutePath().normalize();
        }

        // 1. Direct "config" relative to working dir
        Path cwdConfig = Paths.get("config").toAbsolutePath().normalize();
        if (Files.exists(cwdConfig)) {
            return cwdConfig;
        }

        // 2. Parent directory (e.g. if started from inside frontend/ or electron/)
        Path parentConfig = Paths.get("..", "config").toAbsolutePath().normalize();
        if (Files.exists(parentConfig)) {
            return parentConfig;
        }

        // 3. User directory property
        String userDir = System.getProperty("user.dir", ".");
        Path userConfig = Paths.get(userDir, "config").toAbsolutePath().normalize();
        if (Files.exists(userConfig)) {
            return userConfig;
        }

        // 4. Code source protection domain (where classes/jar are located)
        try {
            File codeSource = new File(StorageManager.class.getProtectionDomain().getCodeSource().getLocation().toURI());
            File dir = codeSource.isDirectory() ? codeSource : codeSource.getParentFile();
            while (dir != null) {
                File candidate = new File(dir, "config");
                if (candidate.exists() && candidate.isDirectory()) {
                    return candidate.toPath().toAbsolutePath().normalize();
                }
                dir = dir.getParentFile();
            }
        } catch (Exception ignored) {}

        return cwdConfig;
    }

    static {
        try {
            Files.createDirectories(CONFIG_PATH);
            System.out.println("[StorageManager] Using config directory: " + CONFIG_DIR);
        } catch (IOException e) {
            e.printStackTrace();
        }

        // Initialize DEFAULT_PACKAGE
        DEFAULT_PACKAGE = new HighlightPackage();
        DEFAULT_PACKAGE.setId(DEFAULT_PACKAGE_ID);
        DEFAULT_PACKAGE.setName("Default");

        // Initialize DEFAULT_HIGHLIGHTS
        WordHighlight h1 = new WordHighlight();
        h1.setId("676135c5-4714-46e8-8792-7af62181095e");
        h1.setWord("ERROR");
        h1.setColorHex("#E64D4D");
        h1.setCaseInsensitive(true);
        h1.setPackageId(DEFAULT_PACKAGE_ID);
        h1.setRegex(false);
        h1.setName("");
        DEFAULT_HIGHLIGHTS.add(h1);

        WordHighlight h2 = new WordHighlight();
        h2.setId("df445c6d-72f6-4083-b9ed-7313a452007f");
        h2.setWord("WARN");
        h2.setColorHex("#FFFF00");
        h2.setCaseInsensitive(true);
        h2.setPackageId(DEFAULT_PACKAGE_ID);
        h2.setRegex(false);
        h2.setName("");
        DEFAULT_HIGHLIGHTS.add(h2);

        WordHighlight h3 = new WordHighlight();
        h3.setId("bbddfd51-72f7-4430-b58c-3783bf1f0782");
        h3.setWord("\\d{4}-\\d{2}-\\d{2}\\s\\d{2}:\\d{2}:\\d{2},\\d{3}");
        h3.setColorHex("#996699");
        h3.setCaseInsensitive(true);
        h3.setPackageId(DEFAULT_PACKAGE_ID);
        h3.setRegex(true);
        h3.setName("Time");
        DEFAULT_HIGHLIGHTS.add(h3);

        WordHighlight h4 = new WordHighlight();
        h4.setId("b6751afd-bf76-49ca-9513-ee013c322448");
        h4.setWord("DEBUG");
        h4.setColorHex("#FFB366");
        h4.setCaseInsensitive(true);
        h4.setPackageId(DEFAULT_PACKAGE_ID);
        h4.setRegex(false);
        h4.setName("");
        DEFAULT_HIGHLIGHTS.add(h4);

        WordHighlight h5 = new WordHighlight();
        h5.setId("b917d8cf-6367-42bd-83d2-aec058c10720");
        h5.setWord("INFO");
        h5.setColorHex("#00FF00");
        h5.setCaseInsensitive(true);
        h5.setPackageId(DEFAULT_PACKAGE_ID);
        h5.setRegex(false);
        h5.setName("");
        DEFAULT_HIGHLIGHTS.add(h5);
    }

    public static boolean isDefaultHighlight(String id) {
        if (id == null) return false;
        for (WordHighlight wh : DEFAULT_HIGHLIGHTS) {
            if (id.equals(wh.getId())) {
                return true;
            }
        }
        return false;
    }

    public static boolean isDefaultPackage(String id) {
        return DEFAULT_PACKAGE_ID.equals(id);
    }

    public static Map<String, String> loadSettings() {
        File file = new File(SETTINGS_FILE);
        if (!file.exists()) {
            return new HashMap<>();
        }
        try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8)) {
            Type mapType = new TypeToken<HashMap<String, String>>(){}.getType();
            Map<String, String> map = gson.fromJson(reader, mapType);
            Map<String, String> result = map != null ? map : new HashMap<>();
            System.out.println("[StorageManager] Loaded " + result.size() + " settings from " + SETTINGS_FILE);
            return result;
        } catch (Exception e) {
            e.printStackTrace();
            return new HashMap<>();
        }
    }

    public static void saveSettings(Map<String, String> settings) {
        try (Writer writer = Files.newBufferedWriter(Paths.get(SETTINGS_FILE), StandardCharsets.UTF_8)) {
            gson.toJson(settings, writer);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private static final Object HOSTS_LOCK = new Object();

    /**
     * Hosts as stored. Passwords are in their stored form ({@code enc:v1:...}); use
     * {@link SecretVault#reveal(String)} to get the plain text, and never send them to the UI.
     * A file that still holds plain text passwords (older versions) is encrypted here, once.
     */
    public static List<HostProfile> loadHosts() {
        synchronized (HOSTS_LOCK) {
            File file = new File(HOSTS_FILE);
            if (!file.exists()) {
                return new ArrayList<>();
            }
            List<HostProfile> result;
            try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8)) {
                Type listType = new TypeToken<ArrayList<HostProfile>>(){}.getType();
                List<HostProfile> list = gson.fromJson(reader, listType);
                result = list != null ? list : new ArrayList<>();
                System.out.println("[StorageManager] Loaded " + result.size() + " hosts from " + HOSTS_FILE);
            } catch (Exception e) {
                e.printStackTrace();
                return new ArrayList<>();
            }

            if (hasPlainPasswords(result)) {
                migratePlainPasswords(result);
            }
            return result;
        }
    }

    public static void saveHosts(List<HostProfile> hosts) {
        synchronized (HOSTS_LOCK) {
            encryptPlainPasswords(hosts);
            try {
                writeHostsAtomically(hosts);
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    /** Encrypts any plain text host password already in the config (called once at start-up). */
    public static void migrateHostPasswords() {
        loadHosts();
    }

    private static boolean hasPlainPasswords(List<HostProfile> hosts) {
        for (HostProfile h : hosts) {
            String p = h.getPassword();
            if (p != null && !p.isEmpty() && !SecretVault.isEncrypted(p)) return true;
        }
        return false;
    }

    /** Encrypts in place. A password that cannot be encrypted is left as it is, so nothing is lost. */
    private static boolean encryptPlainPasswords(List<HostProfile> hosts) {
        boolean changed = false;
        for (HostProfile h : hosts) {
            String p = h.getPassword();
            if (p == null || p.isEmpty() || SecretVault.isEncrypted(p)) continue;
            try {
                h.setPassword(SecretVault.encrypt(p));
                changed = true;
            } catch (SecretUnavailableException e) {
                ActivityLogger.logSystemEvent("HOST_PASSWORD_NOT_ENCRYPTED", "A host password could not be encrypted yet: " + e.getMessage());
            }
        }
        return changed;
    }

    private static void migratePlainPasswords(List<HostProfile> hosts) {
        List<String> plainBefore = new ArrayList<>();
        for (HostProfile h : hosts) plainBefore.add(h.getPassword());

        if (!encryptPlainPasswords(hosts)) return;

        try {
            writeHostsAtomically(hosts);
            // Make sure every password reads back correctly before we call the migration done
            for (int i = 0; i < hosts.size(); i++) {
                String original = plainBefore.get(i);
                if (original == null || original.isEmpty() || SecretVault.isEncrypted(original)) continue;
                if (!original.equals(SecretVault.reveal(hosts.get(i).getPassword()))) {
                    throw new IOException("Encrypted password did not read back correctly");
                }
            }
            ActivityLogger.logSystemEvent("HOST_PASSWORDS_ENCRYPTED", "Saved host passwords were encrypted.");
        } catch (Exception e) {
            // Put the original passwords back so users notice nothing, and try again next time
            for (int i = 0; i < hosts.size(); i++) hosts.get(i).setPassword(plainBefore.get(i));
            try {
                writeHostsAtomically(hosts);
            } catch (Exception ignored) {}
            ActivityLogger.logSystemEvent("HOST_PASSWORD_MIGRATION_FAILED", "Could not encrypt saved passwords: " + e.getMessage());
        }
    }

    private static void writeHostsAtomically(List<HostProfile> hosts) throws IOException {
        Path target = Paths.get(HOSTS_FILE);
        Path tmp = target.resolveSibling(target.getFileName() + ".tmp");
        try (Writer writer = Files.newBufferedWriter(tmp, StandardCharsets.UTF_8)) {
            gson.toJson(hosts, writer);
        }
        try {
            Files.move(tmp, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    public static List<Snippet> loadSnippets() {
        File file = new File(SNIPPETS_FILE);
        if (!file.exists()) {
            return new ArrayList<>();
        }
        try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8)) {
            Type listType = new TypeToken<ArrayList<Snippet>>(){}.getType();
            List<Snippet> list = gson.fromJson(reader, listType);
            List<Snippet> result = list != null ? list : new ArrayList<>();
            System.out.println("[StorageManager] Loaded " + result.size() + " snippets from " + SNIPPETS_FILE);
            return result;
        } catch (Exception e) {
            e.printStackTrace();
            return new ArrayList<>();
        }
    }

    public static void saveSnippets(List<Snippet> snippets) {
        try (Writer writer = Files.newBufferedWriter(Paths.get(SNIPPETS_FILE), StandardCharsets.UTF_8)) {
            gson.toJson(snippets, writer);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    public static List<SnippetPackage> loadPackages() {
        File file = new File(PACKAGES_FILE);
        if (!file.exists()) {
            return new ArrayList<>();
        }
        try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8)) {
            Type listType = new TypeToken<ArrayList<SnippetPackage>>(){}.getType();
            List<SnippetPackage> list = gson.fromJson(reader, listType);
            List<SnippetPackage> result = list != null ? list : new ArrayList<>();
            System.out.println("[StorageManager] Loaded " + result.size() + " snippet packages from " + PACKAGES_FILE);
            return result;
        } catch (Exception e) {
            e.printStackTrace();
            return new ArrayList<>();
        }
    }

    public static void savePackages(List<SnippetPackage> packages) {
        try (Writer writer = Files.newBufferedWriter(Paths.get(PACKAGES_FILE), StandardCharsets.UTF_8)) {
            gson.toJson(packages, writer);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private static volatile List<WordHighlight> cachedHighlights = null;

    public static synchronized List<WordHighlight> loadHighlights() {
        if (cachedHighlights != null) {
            return new ArrayList<>(cachedHighlights);
        }
        List<WordHighlight> list = new ArrayList<>();
        list.addAll(DEFAULT_HIGHLIGHTS);

        File file = new File(HIGHLIGHTS_FILE);
        if (!file.exists()) {
            cachedHighlights = new ArrayList<>(list);
            return list;
        }
        try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8)) {
            Type listType = new TypeToken<ArrayList<WordHighlight>>(){}.getType();
            List<WordHighlight> loaded = gson.fromJson(reader, listType);
            if (loaded != null) {
                for (WordHighlight wh : loaded) {
                    if (!isDefaultHighlight(wh.getId())) {
                        list.add(wh);
                    }
                }
            }
            cachedHighlights = new ArrayList<>(list);
            System.out.println("[StorageManager] Loaded " + cachedHighlights.size() + " highlights from " + HIGHLIGHTS_FILE);
            return list;
        } catch (Exception e) {
            e.printStackTrace();
            return list;
        }
    }

    public static synchronized void saveHighlights(List<WordHighlight> highlights) {
        cachedHighlights = null;
        List<WordHighlight> toSave = new ArrayList<>();
        if (highlights != null) {
            for (WordHighlight wh : highlights) {
                if (!isDefaultHighlight(wh.getId())) {
                    toSave.add(wh);
                }
            }
        }
        try (Writer writer = Files.newBufferedWriter(Paths.get(HIGHLIGHTS_FILE), StandardCharsets.UTF_8)) {
            gson.toJson(toSave, writer);
            cachedHighlights = new ArrayList<>(highlights != null ? highlights : DEFAULT_HIGHLIGHTS);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    public static List<HighlightPackage> loadHighlightPackages() {
        List<HighlightPackage> list = new ArrayList<>();
        list.add(DEFAULT_PACKAGE);

        File file = new File(HIGHLIGHT_PACKAGES_FILE);
        if (!file.exists()) {
            return list;
        }
        try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8)) {
            Type listType = new TypeToken<ArrayList<HighlightPackage>>(){}.getType();
            List<HighlightPackage> loaded = gson.fromJson(reader, listType);
            if (loaded != null) {
                for (HighlightPackage hp : loaded) {
                    if (!isDefaultPackage(hp.getId())) {
                        list.add(hp);
                    }
                }
            }
            System.out.println("[StorageManager] Loaded " + list.size() + " highlight packages from " + HIGHLIGHT_PACKAGES_FILE);
            return list;
        } catch (Exception e) {
            e.printStackTrace();
            return list;
        }
    }

    public static void saveHighlightPackages(List<HighlightPackage> highlightPackages) {
        List<HighlightPackage> toSave = new ArrayList<>();
        if (highlightPackages != null) {
            for (HighlightPackage hp : highlightPackages) {
                if (!isDefaultPackage(hp.getId())) {
                    toSave.add(hp);
                }
            }
        }
        try (Writer writer = Files.newBufferedWriter(Paths.get(HIGHLIGHT_PACKAGES_FILE), StandardCharsets.UTF_8)) {
            gson.toJson(toSave, writer);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
