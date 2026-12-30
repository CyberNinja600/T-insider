#!/bin/bash
# Exit on error
set -e

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORTABLE_JDK_DIR="${SCRIPT_DIR}/.jdks"
LOCAL_JDK_HOME="${PORTABLE_JDK_DIR}/jdk-21"

# On macOS, the actual JAVA_HOME is inside Contents/Home of the extracted bundle
OS_TYPE=$(uname -s)
if [ "$OS_TYPE" = "Darwin" ]; then
    LOCAL_JAVA_BIN="${LOCAL_JDK_HOME}/Contents/Home/bin/java"
else
    LOCAL_JAVA_BIN="${LOCAL_JDK_HOME}/bin/java"
fi

# Auto-update (see update/auto-update.sh and splash/launcher.config.properties). Never blocks the launch.
# After a successful update this script itself may have changed, so restart it once on the new version.
if [ -z "$TINSIDER_UPDATED" ] && [ -f "${SCRIPT_DIR}/update/auto-update.sh" ]; then
    UPDATE_RC=0
    bash "${SCRIPT_DIR}/update/auto-update.sh" "$SCRIPT_DIR" || UPDATE_RC=$?
    if [ "$UPDATE_RC" = "10" ]; then
        export TINSIDER_UPDATED=1
        exec bash "${SCRIPT_DIR}/tinsider.sh" "$@"
    fi
fi

is_java21_or_higher() {
    local java_cmd="$1"
    if [ -x "$java_cmd" ]; then
        local version_info
        version_info=$("$java_cmd" -version 2>&1)
        # Match version "21" or higher
        if [[ "$version_info" =~ version\ \"(2[1-9]|[3-9][0-9]+) ]]; then
            return 0
        fi
    fi
    return 1
}

# 1. Check if local portable JDK is already set up and valid
if is_java21_or_higher "$LOCAL_JAVA_BIN"; then
    echo "[INFO] Using portable JDK 21 from $LOCAL_JDK_HOME"
    if [ "$OS_TYPE" = "Darwin" ]; then
        export JAVA_HOME="${LOCAL_JDK_HOME}/Contents/Home"
    else
        export JAVA_HOME="$LOCAL_JDK_HOME"
    fi
    export PATH="${JAVA_HOME}/bin:${PATH}"

# 2. Check if system Java is valid (JDK 21+)
elif command -v java >/dev/null 2>&1 && is_java21_or_higher "$(command -v java)"; then
    echo "[INFO] Compatible system Java (21+) detected."
else
    # 3. Download and extract portable JDK 21
    echo "[INFO] No compatible Java 21+ detected. Automating setup..."
    echo "[INFO] Downloading a self-contained portable JDK 21 (Eclipse Temurin) to run the application..."
    
    mkdir -p "$PORTABLE_JDK_DIR"
    
    if [ -d "$LOCAL_JDK_HOME" ]; then
        echo "[WARN] Found existing but invalid JDK directory. Cleaning up..."
        rm -rf "$LOCAL_JDK_HOME"
    fi
    
    if [ "$OS_TYPE" = "Darwin" ]; then
        OS="mac"
    elif [ "$OS_TYPE" = "Linux" ]; then
        OS="linux"
    else
        echo "[ERROR] Unsupported operating system: $OS_TYPE"
        exit 1
    fi

    ARCH_TYPE=$(uname -m)
    if [ "$ARCH_TYPE" = "x86_64" ]; then
        ARCH="x64"
    elif [ "$ARCH_TYPE" = "arm64" ] || [ "$ARCH_TYPE" = "aarch64" ]; then
        ARCH="aarch64"
    else
        echo "[ERROR] Unsupported architecture: $ARCH_TYPE"
        exit 1
    fi

    URL="https://api.adoptium.net/v3/binary/latest/21/ga/${OS}/${ARCH}/jdk/hotspot/normal/eclipse"
    TAR_PATH="${PORTABLE_JDK_DIR}/jdk.tar.gz"

    echo "[INFO] Fetching JDK from Adoptium..."
    if command -v curl >/dev/null 2>&1; then
        curl -L -o "$TAR_PATH" "$URL"
    elif command -v wget >/dev/null 2>&1; then
        wget -O "$TAR_PATH" "$URL"
    else
        echo "[ERROR] Neither curl nor wget found. Please install curl or wget."
        exit 1
    fi

    echo "[INFO] Extracting files..."
    tar -xzf "$TAR_PATH" -C "$PORTABLE_JDK_DIR"
    rm -f "$TAR_PATH"

    # Find the newly extracted folder (the only folder that is not 'jdk-21') and rename it
    EXTRACTED_DIR=$(find "$PORTABLE_JDK_DIR" -maxdepth 1 -type d -not -path "$PORTABLE_JDK_DIR" -not -name "jdk-21" | head -n 1)
    if [ -n "$EXTRACTED_DIR" ]; then
        mv "$EXTRACTED_DIR" "$LOCAL_JDK_HOME"
    else
        echo "[ERROR] Could not find extracted JDK directory."
        exit 1
    fi

    echo "[INFO] Portable JDK 21 installed successfully!"
    if [ "$OS_TYPE" = "Darwin" ]; then
        export JAVA_HOME="${LOCAL_JDK_HOME}/Contents/Home"
    else
        export JAVA_HOME="$LOCAL_JDK_HOME"
    fi
    export PATH="${JAVA_HOME}/bin:${PATH}"
fi

# Ensure maven wrapper is executable
chmod +x "${SCRIPT_DIR}/mvnw"

mkdir -p "${SCRIPT_DIR}/logs"
# Work out whether the UI must be (re)built: first run, or the code changed since the last build (git pull / update)
NEED_BUILD=0
NEED_DEPS=0
CUR_COMMIT=""
BUILT_COMMIT=""
STAMP_FILE="${SCRIPT_DIR}/frontend/dist/.build-commit"
if command -v git >/dev/null 2>&1 && [ -d "${SCRIPT_DIR}/.git" ]; then
    CUR_COMMIT="$(git -C "$SCRIPT_DIR" rev-parse HEAD 2>/dev/null || true)"
fi
[ ! -f "${SCRIPT_DIR}/frontend/dist/index.html" ] && NEED_BUILD=1
if [ -n "$CUR_COMMIT" ]; then
    [ -f "$STAMP_FILE" ] && BUILT_COMMIT="$(head -n 1 "$STAMP_FILE" | tr -d '[:space:]')"
    [ "$BUILT_COMMIT" != "$CUR_COMMIT" ] && NEED_BUILD=1
fi
# Reinstall npm packages only when a package manifest changed since the last build
if [ "$NEED_BUILD" = "1" ] && [ -n "$BUILT_COMMIT" ]; then
    git -C "$SCRIPT_DIR" diff --quiet "$BUILT_COMMIT" "$CUR_COMMIT" -- package.json package-lock.json frontend/package.json frontend/package-lock.json >/dev/null 2>&1 || NEED_DEPS=1
fi

# Node.js is only required to install dependencies / build the UI
if [ ! -d "${SCRIPT_DIR}/node_modules/electron" ] || [ ! -d "${SCRIPT_DIR}/frontend/node_modules" ] || [ "$NEED_BUILD" = "1" ] || [ "$NEED_DEPS" = "1" ]; then
    if ! command -v npm >/dev/null 2>&1; then
        echo "[ERROR] Node.js / npm was not found. T-Insider needs Node.js 18+ to run its desktop app."
        echo "        Install it from https://nodejs.org and start T-Insider again."
        exit 1
    fi
fi

# Install Electron + frontend dependencies on first run (or after node_modules was deleted)
if [ ! -d "${SCRIPT_DIR}/node_modules/electron" ]; then
    echo "[INFO] Installing desktop app dependencies (first run, this can take a few minutes)..."
    (cd "$SCRIPT_DIR" && npm install >> "${SCRIPT_DIR}/logs/npm-install.log" 2>&1)
elif [ "$NEED_DEPS" = "1" ]; then
    echo "[INFO] Updating dependencies..."
    (cd "$SCRIPT_DIR" && npm install >> "${SCRIPT_DIR}/logs/npm-install.log" 2>&1)
fi
# npm's Electron postinstall can finish without unpacking the binary: retry Electron's own installer once
if [ -d "${SCRIPT_DIR}/node_modules/electron" ] && [ ! -s "${SCRIPT_DIR}/node_modules/electron/path.txt" ]; then
    echo "[INFO] Electron runtime is missing - trying to repair it..."
    (cd "${SCRIPT_DIR}/node_modules/electron" && node install.js >> "${SCRIPT_DIR}/logs/npm-install.log" 2>&1) || true
fi
if [ ! -d "${SCRIPT_DIR}/frontend/node_modules" ]; then
    echo "[INFO] Installing frontend dependencies..."
    (cd "${SCRIPT_DIR}/frontend" && npm install >> "${SCRIPT_DIR}/logs/npm-install.log" 2>&1)
fi

# Build the frontend on first run and after every update (code changed since the last build)
if [ "$NEED_BUILD" = "1" ]; then
    echo "[INFO] Building frontend..."
    if (cd "${SCRIPT_DIR}/frontend" && npm run build >> "${SCRIPT_DIR}/logs/npm-build.log" 2>&1); then
        # Remember which commit this build belongs to, only when the build succeeded
        if [ -n "$CUR_COMMIT" ] && [ -f "${SCRIPT_DIR}/frontend/dist/index.html" ]; then
            echo "$CUR_COMMIT" > "$STAMP_FILE"
        fi
    else
        echo "[WARN] Frontend build failed - see logs/npm-build.log"
    fi
fi

echo "[INFO] Executing headless backend via Maven Wrapper..."
cd "$SCRIPT_DIR"
mkdir -p "${SCRIPT_DIR}/logs"

# Start backend in background if not already running
if ! nc -z 127.0.0.1 8765 >/dev/null 2>&1; then
    nohup ./mvnw compile exec:java > "${SCRIPT_DIR}/logs/backend.log" 2>&1 &
    echo "[INFO] Waiting for backend server on http://localhost:8765..."
    for i in {1..30}; do
        if nc -z 127.0.0.1 8765 >/dev/null 2>&1; then
            break
        fi
        sleep 0.5
    done
fi

echo "[INFO] Launching T-Insider desktop app..."
# Always run inside the Electron app. There is intentionally NO browser fallback:
# the backend is also reachable at http://localhost:8765 for anyone who opens that link manually.
if [ -x "${SCRIPT_DIR}/node_modules/.bin/electron" ]; then
    ELECTRON_FLAGS=""
    # Chromium refuses to start as root (common on Kali) unless the sandbox is disabled
    if [ "$(id -u)" = "0" ]; then
        echo "[WARN] Running as root - launching Electron with --no-sandbox."
        ELECTRON_FLAGS="--no-sandbox"
    fi
    # Tell Electron the backend is already starting, so it waits for it instead of starting another one
    TINSIDER_BACKEND_STARTED=1 "${SCRIPT_DIR}/node_modules/.bin/electron" $ELECTRON_FLAGS "${SCRIPT_DIR}/electron/main.cjs" &
else
    echo "[ERROR] The Electron desktop runtime is not installed (npm install may have failed)."
    echo "        See logs/npm-install.log, fix the problem and start T-Insider again."
    echo "        The backend is running; you can still open http://localhost:8765 in a browser manually."
    exit 1
fi
