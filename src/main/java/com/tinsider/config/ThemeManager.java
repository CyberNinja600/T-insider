package com.tinsider.config;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.Document;
import org.w3c.dom.NodeList;

public class ThemeManager {

    private static Color parseColorFromPlist(Map<String, String> plist, String key, Color fallback) {
        String base64 = plist.get(key);
        if (base64 == null) return fallback;
        try {
            byte[] decoded = Base64.getDecoder().decode(base64);
            String ascii = new String(decoded, StandardCharsets.US_ASCII);
            Pattern pattern = Pattern.compile("([01]\\.[0-9]+|1|0)\\s+([01]\\.[0-9]+|1|0)\\s+([01]\\.[0-9]+|1|0)");
            Matcher matcher = pattern.matcher(ascii);
            if (matcher.find()) {
                float r = Float.parseFloat(matcher.group(1));
                float g = Float.parseFloat(matcher.group(2));
                float b = Float.parseFloat(matcher.group(3));
                return new Color(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
            }
        } catch (Exception ignored) {}
        return fallback;
    }

    public static TerminalTheme loadThemeFromFile(File file) {
        Map<String, String> plist = new HashMap<>();
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            DocumentBuilder builder = factory.newDocumentBuilder();
            Document doc = builder.parse(file);
            doc.getDocumentElement().normalize();
            
            NodeList keyList = doc.getElementsByTagName("key");
            NodeList dataList = doc.getElementsByTagName("data");
            
            for (int i = 0; i < keyList.getLength(); i++) {
                String key = keyList.item(i).getTextContent();
                if (i < dataList.getLength()) {
                    String data = dataList.item(i).getTextContent();
                    plist.put(key, data.trim());
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }

        String themeName = file.getName().replace(".terminal", "");
        if (themeName.length() > 0) {
            themeName = themeName.substring(0, 1).toUpperCase() + themeName.substring(1);
        }

        Color bg = parseColorFromPlist(plist, "BackgroundColor", new Color(9, 15, 34));
        Color text = parseColorFromPlist(plist, "TextColor", new Color(226, 232, 240));
        Color cursor = parseColorFromPlist(plist, "CursorColor", new Color(0, 173, 181));
        Color selection = parseColorFromPlist(plist, "SelectionColor", new Color(22, 27, 48));

        TerminalTheme theme = new TerminalTheme(themeName, bg, text, cursor, selection);

        String[] ansiKeys = {
            "ANSIBlackColor", "ANSIRedColor", "ANSIGreenColor", "ANSIYellowColor",
            "ANSIBlueColor", "ANSIMagentaColor", "ANSICyanColor", "ANSIWhiteColor",
            "ANSIBrightBlackColor", "ANSIBrightRedColor", "ANSIBrightGreenColor", "ANSIBrightYellowColor",
            "ANSIBrightBlueColor", "ANSIBrightMagentaColor", "ANSIBrightCyanColor", "ANSIBrightWhiteColor"
        };

        for (int i = 0; i < 16; i++) {
            Color fallback = new Color(128, 128, 128);
            theme.setAnsiColor(i, parseColorFromPlist(plist, ansiKeys[i], fallback));
        }

        return theme;
    }

    /** Themes shipped with the app (tracked in git, always available to every user). */
    public static final String BUNDLED_THEMES_DIR_NAME = "bundled-themes";
    /** The user's own themes (git-ignored, never overwritten by updates). */
    public static final String USER_THEMES_DIR_NAME = "themes";

    public static File resolveThemesDir() {
        return resolveDir("TINSIDER_THEMES_DIR", USER_THEMES_DIR_NAME);
    }

    public static File resolveBundledThemesDir() {
        return resolveDir("TINSIDER_BUNDLED_THEMES_DIR", BUNDLED_THEMES_DIR_NAME);
    }

    private static File resolveDir(String envName, String dirName) {
        String env = System.getenv(envName);
        if (env != null && !env.isEmpty()) {
            File p = new File(env);
            if (p.exists() && p.isDirectory()) return p;
        }

        // 1. Direct directory in the working directory
        File cwdThemes = new File(dirName);
        if (cwdThemes.exists() && cwdThemes.isDirectory()) {
            return cwdThemes;
        }

        // 2. Parent directory
        File parentThemes = new File("../" + dirName);
        if (parentThemes.exists() && parentThemes.isDirectory()) {
            return parentThemes;
        }

        // 3. User directory
        String userDir = System.getProperty("user.dir", ".");
        File userThemes = new File(userDir, dirName);
        if (userThemes.exists() && userThemes.isDirectory()) {
            return userThemes;
        }

        // 4. Code source protection domain
        try {
            File codeSource = new File(ThemeManager.class.getProtectionDomain().getCodeSource().getLocation().toURI());
            File dir = codeSource.isDirectory() ? codeSource : codeSource.getParentFile();
            while (dir != null) {
                File candidate = new File(dir, dirName);
                if (candidate.exists() && candidate.isDirectory()) {
                    return candidate;
                }
                dir = dir.getParentFile();
            }
        } catch (Exception ignored) {}

        return cwdThemes;
    }

    private static void loadThemesFrom(File dir, java.util.List<TerminalTheme> list, java.util.Set<String> seenFiles) {
        if (dir == null || !dir.exists() || !dir.isDirectory()) return;
        File[] files = dir.listFiles((d, name) -> name.toLowerCase().endsWith(".terminal"));
        if (files == null) return;
        java.util.Arrays.sort(files, java.util.Comparator.comparing(File::getName));
        for (File f : files) {
            // A bundled theme always wins over a user file with the same name
            if (!seenFiles.add(f.getName().toLowerCase())) continue;
            try {
                TerminalTheme t = loadThemeFromFile(f);
                if (t != null) {
                    list.add(t);
                }
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    /** Bundled themes first (always present), then any extra themes the user dropped into themes/. */
    public static java.util.List<TerminalTheme> loadAllThemes() {
        java.util.List<TerminalTheme> list = new java.util.ArrayList<>();
        java.util.Set<String> seenFiles = new java.util.HashSet<>();
        File bundledDir = resolveBundledThemesDir();
        File userDir = resolveThemesDir();
        loadThemesFrom(bundledDir, list, seenFiles);
        if (userDir != null && !userDir.getAbsoluteFile().equals(bundledDir.getAbsoluteFile())) {
            loadThemesFrom(userDir, list, seenFiles);
        }

        // Always include default space blue
        list.add(0, new TerminalTheme("Default Space Blue",
                new Color(8, 9, 14),
                new Color(205, 217, 225),
                new Color(205, 217, 225),
                new Color(27, 30, 46)));

        return list;
    }

    public static Map<String, Object> toMap(TerminalTheme theme) {
        Map<String, Object> map = new HashMap<>();
        map.put("name", theme.getName());
        map.put("background", theme.getBackgroundColor().toHex());
        map.put("foreground", theme.getTextColor().toHex());
        map.put("cursor", theme.getCursorColor().toHex());
        map.put("selection", theme.getSelectionColor().toHex());

        java.util.List<String> ansi = new java.util.ArrayList<>();
        for (int i = 0; i < 16; i++) {
            ansi.add(theme.getAnsiColor(i).toHex());
        }
        map.put("ansiColors", ansi);

        Map<String, String> colorsMap = new HashMap<>();
        for (Map.Entry<String, Color> entry : theme.getColorsMap().entrySet()) {
            if (entry.getValue() != null) {
                colorsMap.put(entry.getKey(), entry.getValue().toHex());
            }
        }
        map.put("colors", colorsMap);

        return map;
    }
}
