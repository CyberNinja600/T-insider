package com.tinsider;

import com.tinsider.server.BackendServer;
import com.tinsider.storage.StorageManager;
import com.tinsider.util.StartupSignal;

public class Launcher {
    public static void main(String[] args) {
        // Silence redundant Apache MINA SSHD log warnings to keep console output perfectly clean
        System.setProperty("org.slf4j.simpleLogger.log.org.apache.sshd", "error");
        System.setProperty("org.slf4j.simpleLogger.log.org.apache.sshd.client.keyverifier.AcceptAllServerKeyVerifier", "error");

        int port = 8765;
        if (args != null && args.length > 0) {
            try {
                port = Integer.parseInt(args[0]);
            } catch (NumberFormatException ignored) {}
        } else {
            String envPort = System.getenv("PORT");
            if (envPort != null) {
                try {
                    port = Integer.parseInt(envPort);
                } catch (NumberFormatException ignored) {}
            }
        }

        StartupSignal.signalApplicationStarting();
        // encrypt host passwords saved as plain text by older versions, before anything reads them
        StorageManager.migrateHostPasswords();
        BackendServer.start(port);

        // Clean shutdown hook
        Runtime.getRuntime().addShutdownHook(new Thread(BackendServer::stop));
    }
}

