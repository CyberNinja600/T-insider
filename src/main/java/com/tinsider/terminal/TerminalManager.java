package com.tinsider.terminal;

import com.pty4j.PtyProcess;
import com.pty4j.PtyProcessBuilder;
import com.tinsider.model.HostProfile;
import com.tinsider.model.ParsedUrl;
import com.tinsider.security.SecretVault;
import com.tinsider.util.ActivityLogger;
import org.apache.sshd.client.SshClient;
import org.apache.sshd.client.channel.ChannelShell;
import org.apache.sshd.client.session.ClientSession;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class TerminalManager {
    private static final TerminalManager INSTANCE = new TerminalManager();

    public static TerminalManager getInstance() {
        return INSTANCE;
    }

    private final Map<String, TerminalSession> activeSessions = new ConcurrentHashMap<>();

    private TerminalManager() {}

    public TerminalSession getSession(String sessionId) {
        return activeSessions.get(sessionId);
    }

    public Collection<TerminalSession> getAllSessions() {
        return Collections.unmodifiableCollection(activeSessions.values());
    }

    public TerminalSession openLocalSession(String sessionId, String shellType, int cols, int rows) throws Exception {
        closeSession(sessionId);

        String[] cmd;
        boolean isWindows = System.getProperty("os.name").toLowerCase().contains("win");
        String finalTitle = (shellType != null && !shellType.isEmpty()) ? shellType : (isWindows ? "PowerShell" : "bash");

        if (!isWindows) {
            String shell = System.getenv("SHELL");
            if (shell == null || shell.isEmpty()) {
                shell = "/bin/bash";
            }
            if (shell.endsWith("bash") || shell.endsWith("zsh") || shell.endsWith("sh")) {
                cmd = new String[]{shell, "-i", "-l"};
            } else {
                cmd = new String[]{shell, "-i"};
            }
        } else {
            if ("CMD".equalsIgnoreCase(shellType)) {
                cmd = new String[]{"cmd.exe"};
            } else if ("Bash".equalsIgnoreCase(shellType) || "Git Bash".equalsIgnoreCase(shellType)) {
                String bashPath = findWindowsBash();
                cmd = new String[]{bashPath, "--login"};
            } else if ("WSL".equalsIgnoreCase(shellType)) {
                cmd = new String[]{"wsl.exe"};
            } else {
                cmd = new String[]{"powershell.exe"};
            }
        }

        Map<String, String> envs = new HashMap<>(System.getenv());
        envs.put("TERM", "xterm-256color");

        PtyProcess process = new PtyProcessBuilder()
                .setCommand(cmd)
                .setEnvironment(envs)
                .start();

        PtyTerminalSession session = new PtyTerminalSession(sessionId, finalTitle, process);
        if (cols > 0 && rows > 0) {
            session.resize(cols, rows);
        }

        session.setCloseHandler(() -> activeSessions.remove(sessionId));
        activeSessions.put(sessionId, session);
        ActivityLogger.logTerminalChange(finalTitle, "OPEN", "Opened local terminal session: " + sessionId + " (" + finalTitle + ")");
        return session;
    }

    public TerminalSession openSshSession(String sessionId, HostProfile host, int cols, int rows) throws Exception {
        closeSession(sessionId);

        final String connectUser;
        final String connectIp;
        final int connectPort;

        if (host.getUrl() != null && !host.getUrl().isEmpty()) {
            ParsedUrl parsed = ParsedUrl.parseSshUrl(host.getUrl(), host.getUsername());
            connectUser = parsed.getUsername();
            connectIp = parsed.getHost();
            connectPort = parsed.getPort();
        } else {
            connectUser = host.getUsername();
            connectIp = host.getIp();
            connectPort = host.getPort() > 0 ? host.getPort() : 22;
        }

        // Decrypt first: a password that cannot be read fails right away, before any network traffic
        final String plainPassword = SecretVault.reveal(host.getPassword());

        SshClient client = SshClient.setUpDefaultClient();
        org.apache.sshd.core.CoreModuleProperties.HEARTBEAT_INTERVAL.set(client, Duration.ofSeconds(15));
        org.apache.sshd.core.CoreModuleProperties.HEARTBEAT_REQUEST.set(client, "keepalive@openssh.com");
        client.start();

        try {
        ClientSession session = client.connect(connectUser, connectIp, connectPort)
                .verify(8000)
                .getSession();

        if (plainPassword != null && !plainPassword.isEmpty()) {
            session.addPasswordIdentity(plainPassword);
        }

        // Support private key authentication if keyPath is specified
        if (host.getKeyPath() != null && !host.getKeyPath().trim().isEmpty()) {
            try {
                java.nio.file.Path p = Paths.get(host.getKeyPath().trim());
                if (Files.exists(p)) {
                    org.apache.sshd.common.util.security.SecurityUtils.loadKeyPairIdentities(
                            session,
                            null,
                            Files.newInputStream(p),
                            null
                    ).forEach(session::addPublicKeyIdentity);
                }
            } catch (Exception e) {
                ActivityLogger.logSystemEvent("SSH_KEY_LOAD_WARN", "Could not load SSH key: " + e.getMessage());
            }
        }

        session.auth().verify(10000);

        ChannelShell channel = session.createShellChannel();
        channel.setPtyType("xterm-256color");
        int safeCols = cols > 0 ? cols : 80;
        int safeRows = rows > 0 ? rows : 24;
        channel.setPtyColumns(safeCols);
        channel.setPtyLines(safeRows);
        channel.open().verify(8000);

        String title = (host.getName() != null && !host.getName().isEmpty()) ? host.getName() : (connectUser + "@" + connectIp);
        SshTerminalSession sshSession = new SshTerminalSession(sessionId, title, client, session, channel);
        sshSession.setCloseHandler(() -> activeSessions.remove(sessionId));
        activeSessions.put(sessionId, sshSession);
        ActivityLogger.logSystemEvent("SSH_CONNECTION_SUCCESS", "Successfully established SSH connection to host: " + title);
        return sshSession;
        } catch (Exception e) {
            // do not leave the client threads running after a failed connection
            try { client.stop(); } catch (Exception ignored) {}
            throw e;
        }
    }

    public void closeSession(String sessionId) {
        TerminalSession session = activeSessions.remove(sessionId);
        if (session != null) {
            session.close();
        }
    }

    public List<Map<String, String>> detectAvailableShells() {
        List<Map<String, String>> shells = new ArrayList<>();
        boolean isWindows = System.getProperty("os.name").toLowerCase().contains("win");

        if (isWindows) {
            shells.add(Map.of("id", "powershell", "name", "PowerShell", "type", "local"));
            shells.add(Map.of("id", "cmd", "name", "Command Prompt", "type", "local"));

            String bashPath = findWindowsBash();
            if (bashPath != null && new File(bashPath).exists()) {
                shells.add(Map.of("id", "bash", "name", "Git Bash", "type", "local", "path", bashPath));
            }

            File wslPath = new File("C:\\Windows\\System32\\wsl.exe");
            if (wslPath.exists()) {
                shells.add(Map.of("id", "wsl", "name", "WSL (Linux)", "type", "local"));
            }
        } else {
            String defaultShell = System.getenv("SHELL");
            if (defaultShell != null && !defaultShell.isEmpty()) {
                shells.add(Map.of("id", "default", "name", "Default (" + new File(defaultShell).getName() + ")", "type", "local", "path", defaultShell));
            }
            if (new File("/bin/bash").exists()) {
                shells.add(Map.of("id", "bash", "name", "Bash", "type", "local", "path", "/bin/bash"));
            }
            if (new File("/bin/zsh").exists()) {
                shells.add(Map.of("id", "zsh", "name", "Zsh", "type", "local", "path", "/bin/zsh"));
            }
        }
        return shells;
    }

    private static String findWindowsBash() {
        File path1 = new File("C:\\Program Files\\Git\\bin\\bash.exe");
        if (path1.exists()) return path1.getAbsolutePath();

        File path2 = new File("C:\\Program Files (x86)\\Git\\bin\\bash.exe");
        if (path2.exists()) return path2.getAbsolutePath();

        String userHome = System.getProperty("user.home");
        if (userHome != null) {
            File path3 = new File(userHome + "\\AppData\\Local\\Programs\\Git\\bin\\bash.exe");
            if (path3.exists()) return path3.getAbsolutePath();
        }

        String pathEnv = System.getenv("PATH");
        if (pathEnv != null) {
            for (String part : pathEnv.split(File.pathSeparator)) {
                File candidate = new File(part, "git.exe");
                if (candidate.exists()) {
                    File parent = candidate.getParentFile();
                    if (parent != null) {
                        File gitRoot = parent.getParentFile();
                        if (gitRoot != null) {
                            File bash1 = new File(gitRoot, "bin\\bash.exe");
                            if (bash1.exists()) return bash1.getAbsolutePath();
                            File bash2 = new File(gitRoot, "usr\\bin\\bash.exe");
                            if (bash2.exists()) return bash2.getAbsolutePath();
                        }
                    }
                }
                File bashCandidate = new File(part, "bash.exe");
                if (bashCandidate.exists()) return bashCandidate.getAbsolutePath();
            }
        }

        File wslBash = new File("C:\\Windows\\System32\\bash.exe");
        if (wslBash.exists()) return wslBash.getAbsolutePath();

        return "bash.exe";
    }
}
