package com.tinsider.e2e.ui.helper;

import java.util.regex.Pattern;

/**
 * @author khan.shams
 * @since 12/15/2026
 */
public final class PatternHelper {

    private PatternHelper() {}

    public static Pattern exactText(String text) {
        return Pattern.compile("^\\s*" + escape(text) + "\\s*$", Pattern.CASE_INSENSITIVE);
    }

    /** Button text, ignoring the icon glyph (private-use character) rendered in front of it. */
    public static Pattern buttonLabel(String text) {
        return Pattern.compile(
                "^[\\s\\uE000-\\uF8FF]*" + escape(text) + "[\\s\\uE000-\\uF8FF]*$", Pattern.CASE_INSENSITIVE);
    }

    public static Pattern containsText(String text) {
        return Pattern.compile(".*" + escape(text) + ".*", Pattern.CASE_INSENSITIVE);
    }

    /**
     * Text that may be broken by line wraps: the terminal wraps long lines, so whitespace is allowed
     * between every character.
     */
    public static Pattern wrappedText(String text) {
        StringBuilder regex = new StringBuilder();

        for (char c : text.replaceAll("\\s+", "").toCharArray()) {
            regex.append(escape(String.valueOf(c))).append("\\s*");
        }

        return Pattern.compile(".*" + regex + ".*", Pattern.DOTALL);
    }

    /** Escapes regex characters with escapes that Java and JavaScript (Playwright) both understand. */
    private static String escape(String text) {
        return text.replaceAll("[\\\\^$.|?*+()\\[\\]{}\\-]", "\\\\$0");
    }
}
