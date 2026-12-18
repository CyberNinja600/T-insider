package com.tinsider.security;

import com.tinsider.util.ActivityLogger;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermission;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Encrypts saved secrets (host passwords) with AES-256-GCM.
 *
 * <p>Stored values look like {@code enc:v1:<base64(iv + ciphertext)>}. The master key is random and
 * lives in the user's profile, never in the project or its {@code config/} folder:
 * <ul>
 *   <li>Windows: {@code %APPDATA%\T-Insider\master.key}, wrapped with DPAPI (current user only)</li>
 *   <li>Linux / macOS: {@code ~/.config/t-insider/master.key}, readable by the owner only</li>
 * </ul>
 * Set {@code TINSIDER_KEY_DIR} to use another folder (the e2e tests do).
 */
public final class SecretVault {

    public static final String PREFIX = "enc:v1:";

    private static final String KEY_FILE_NAME = "master.key";
    private static final int KEY_BYTES = 32;
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    private static SecretKeySpec key;

    private SecretVault() {}

    public static boolean isEncrypted(String value) {
        return value != null && value.startsWith(PREFIX);
    }

    /** Always encrypts, so a plain password that happens to start with the prefix is still protected. */
    public static String encrypt(String plain) throws SecretUnavailableException {
        if (plain == null || plain.isEmpty()) return plain;
        try {
            byte[] iv = new byte[IV_BYTES];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getKey(), new GCMParameterSpec(TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));

            byte[] combined = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);
            return PREFIX + Base64.getEncoder().encodeToString(combined);
        } catch (SecretUnavailableException e) {
            throw e;
        } catch (Exception e) {
            throw new SecretUnavailableException("Could not encrypt the secret", e);
        }
    }

    /**
     * Plain text of a stored value. Values without the prefix are plain already (legacy files that
     * are not migrated yet, or an ad-hoc connection) and are returned unchanged.
     */
    public static String reveal(String stored) throws SecretUnavailableException {
        if (!isEncrypted(stored)) return stored;
        try {
            byte[] combined = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            if (combined.length <= IV_BYTES) {
                throw new IllegalArgumentException("Encrypted value is too short");
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                    Cipher.DECRYPT_MODE,
                    getKey(),
                    new GCMParameterSpec(TAG_BITS, combined, 0, IV_BYTES));
            byte[] plain = cipher.doFinal(combined, IV_BYTES, combined.length - IV_BYTES);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (SecretUnavailableException e) {
            throw e;
        } catch (Exception e) {
            throw new SecretUnavailableException("The saved secret cannot be decrypted", e);
        }
    }

    // ---- key management ----

    private static synchronized SecretKeySpec getKey() throws SecretUnavailableException {
        if (key != null) return key;

        Path dir = keyDir();
        Path file = dir.resolve(KEY_FILE_NAME);
        try {
            Files.createDirectories(dir);
            restrictToOwner(dir, true);

            if (Files.exists(file)) {
                byte[] raw = tryUnwrap(file);
                if (raw != null) {
                    key = new SecretKeySpec(raw, "AES");
                    return key;
                }
                // Cannot be read here (other Windows user, damaged file...). Keep it aside instead of
                // deleting it, and start a fresh key: passwords saved with the old key must be re-entered.
                Path aside = dir.resolve(KEY_FILE_NAME + ".unreadable-" + System.currentTimeMillis());
                Files.move(file, aside, StandardCopyOption.REPLACE_EXISTING);
                ActivityLogger.logSystemEvent(
                        "SECRET_KEY_UNREADABLE",
                        "The saved-password key could not be read; created a new one. Old file kept as "
                                + aside.getFileName());
            }

            byte[] raw = new byte[KEY_BYTES];
            RANDOM.nextBytes(raw);
            writeKeyFile(file, raw);
            key = new SecretKeySpec(raw, "AES");
            return key;
        } catch (IOException e) {
            throw new SecretUnavailableException("The encryption key could not be stored", e);
        }
    }

    static Path keyDir() {
        String env = System.getenv("TINSIDER_KEY_DIR");
        if (env != null && !env.isBlank()) return Paths.get(env).toAbsolutePath().normalize();

        if (isWindows()) {
            String appData = System.getenv("APPDATA");
            Path base =
                    (appData != null && !appData.isBlank())
                            ? Paths.get(appData)
                            : Paths.get(System.getProperty("user.home"), "AppData", "Roaming");
            return base.resolve("T-Insider");
        }
        String xdg = System.getenv("XDG_CONFIG_HOME");
        Path base =
                (xdg != null && !xdg.isBlank())
                        ? Paths.get(xdg)
                        : Paths.get(System.getProperty("user.home"), ".config");
        return base.resolve("t-insider");
    }

    private static boolean isWindows() {
        return System.getProperty("os.name", "").toLowerCase().contains("win");
    }

    /** File format: {@code dpapi:<base64>} (Windows) or {@code plain:<base64>} (owner-only file). */
    private static void writeKeyFile(Path file, byte[] raw) throws IOException {
        String content = null;
        if (isWindows()) {
            String wrapped = dpapi(true, raw);
            if (wrapped != null) content = "dpapi:" + wrapped;
        }
        if (content == null) {
            if (isWindows()) {
                ActivityLogger.logSystemEvent(
                        "SECRET_KEY_NO_DPAPI", "Windows data protection is unavailable; key stored in an owner-only file");
            }
            content = "plain:" + Base64.getEncoder().encodeToString(raw);
        }

        Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(tmp, content, StandardCharsets.UTF_8);
        restrictToOwner(tmp, false);
        try {
            Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private static byte[] tryUnwrap(Path file) {
        try {
            String content = Files.readString(file, StandardCharsets.UTF_8).trim();
            int colon = content.indexOf(':');
            if (colon < 0) return null;
            String kind = content.substring(0, colon);
            String data = content.substring(colon + 1);

            byte[] raw;
            if ("dpapi".equals(kind)) {
                if (!isWindows()) return null;
                String unwrapped = dpapi(false, Base64.getDecoder().decode(data));
                raw = unwrapped == null ? null : Base64.getDecoder().decode(unwrapped);
            } else if ("plain".equals(kind)) {
                raw = Base64.getDecoder().decode(data);
            } else {
                return null;
            }
            return raw != null && raw.length == KEY_BYTES ? raw : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Windows DPAPI (current user) through PowerShell. Data goes in an environment variable, not the command line. */
    private static String dpapi(boolean protect, byte[] data) {
        String script =
                "Add-Type -AssemblyName System.Security; "
                        + "$b=[Convert]::FromBase64String($env:TINSIDER_DPAPI_DATA); "
                        + "$r=[System.Security.Cryptography.ProtectedData]::"
                        + (protect ? "Protect" : "Unprotect")
                        + "($b,$null,'CurrentUser'); [Convert]::ToBase64String($r)";
        try {
            ProcessBuilder pb =
                    new ProcessBuilder(
                            "powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script);
            pb.environment().put("TINSIDER_DPAPI_DATA", Base64.getEncoder().encodeToString(data));
            pb.redirectErrorStream(false);
            Process process = pb.start();
            process.getOutputStream().close();
            if (!process.waitFor(20, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                return null;
            }
            if (process.exitValue() != 0) return null;
            String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            return out.isEmpty() ? null : out;
        } catch (Exception e) {
            return null;
        }
    }

    private static void restrictToOwner(Path path, boolean directory) {
        try {
            Set<PosixFilePermission> perms =
                    PosixFilePermissions.fromString(directory ? "rwx------" : "rw-------");
            Files.setPosixFilePermissions(path, perms);
        } catch (UnsupportedOperationException | IOException ignored) {
            // Windows: the key is wrapped with DPAPI and lives in the user's own profile
        }
    }
}
