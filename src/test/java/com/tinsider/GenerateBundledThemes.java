package com.tinsider;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.tinsider.config.TerminalTheme;
import com.tinsider.config.ThemeManager;
import org.junit.jupiter.api.Test;

import java.io.FileWriter;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertTrue;

public class GenerateBundledThemes {
    @Test
    public void generateBundledThemesFile() throws Exception {
        List<TerminalTheme> themes = ThemeManager.loadAllThemes();
        assertTrue(themes.size() > 1, "Must find themes in themes/ folder");

        List<Map<String, Object>> themeMaps = new ArrayList<>();
        for (TerminalTheme theme : themes) {
            themeMaps.add(ThemeManager.toMap(theme));
        }

        Gson gson = new GsonBuilder().setPrettyPrinting().create();
        String json = gson.toJson(themeMaps);

        String tsContent = "import { TerminalTheme } from '../types/models';\n\n"
                + "export const BUNDLED_THEMES: TerminalTheme[] = " + json + ";\n";

        Files.createDirectories(Paths.get("frontend/src/data"));
        try (FileWriter writer = new FileWriter("frontend/src/data/bundledThemes.ts")) {
            writer.write(tsContent);
        }
        System.out.println("[ThemeGenerator] Successfully wrote " + themes.size() + " themes to frontend/src/data/bundledThemes.ts");
    }
}
