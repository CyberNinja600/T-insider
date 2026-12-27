#!/bin/bash
# T-Insider Git auto-update for Linux/macOS (counterpart of auto-update.ps1 on Windows).
#
# Fast-forwards the checkout to origin/<target.branch>. It does nothing (and never fails the launch) when:
#   - auto.update.enabled is not true in splash/launcher.config.properties
#   - git is missing or the folder is not a git repository
#   - HEAD is detached, or the active branch is not the target branch
#   - there are uncommitted/untracked changes, or unpushed/diverged commits
#   - a git operation is in progress (index.lock, merge, rebase, cherry-pick)
# Only ever uses --ff-only, so it cannot cause conflicts.
#
# Usage: auto-update.sh [project-dir]
# Exit codes: 0 = nothing changed / skipped, 10 = updated successfully, 1 = error (launch continues anyway)

PROJECT_DIR="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
CONFIG_FILE="${PROJECT_DIR}/splash/launcher.config.properties"
LOG_DIR="${PROJECT_DIR}/logs"
LOG_FILE="${LOG_DIR}/update.log"
mkdir -p "$LOG_DIR" 2>/dev/null

log() { # level, message
    printf '[%s] [%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" "$2" >> "$LOG_FILE" 2>/dev/null
}

read_config() { # key -> value (trimmed, CR removed)
    [ -f "$CONFIG_FILE" ] || return 0
    grep -E "^[[:space:]]*$1[[:space:]]*=" "$CONFIG_FILE" | tail -n 1 | cut -d= -f2- | tr -d '\r' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//'
}

ENABLED="$(read_config auto.update.enabled)"
[ -z "$ENABLED" ] && ENABLED="$(read_config auto.update)"
if [ "$ENABLED" != "true" ]; then
    log INFO "Auto-update disabled in launcher.config.properties."
    exit 0
fi

TARGET_BRANCH="$(read_config target.branch)"
[ -z "$TARGET_BRANCH" ] && TARGET_BRANCH="main"

say() { echo "[INFO] $1"; }

log INFO "Starting auto-update verification (target branch: $TARGET_BRANCH)..."

if ! command -v git >/dev/null 2>&1; then
    log INFO "Git is not installed. Auto-update skipped."
    exit 0
fi

git_() { git -C "$PROJECT_DIR" "$@"; }

if [ "$(git_ rev-parse --is-inside-work-tree 2>/dev/null)" != "true" ]; then
    log INFO "Directory is not a Git repository. Auto-update skipped."
    exit 0
fi

# Never prompt for credentials, and give up when a transfer stalls (no total time limit, like the Windows updater)
export GIT_TERMINAL_PROMPT=0
export GIT_ASKPASS=echo
export GIT_HTTP_LOW_SPEED_LIMIT=1
export GIT_HTTP_LOW_SPEED_TIME=30
export GIT_SSH_COMMAND="${GIT_SSH_COMMAND:-ssh} -o BatchMode=yes -o ConnectTimeout=15"

GIT_DIR_PATH="$(git_ rev-parse --absolute-git-dir 2>/dev/null)"
[ -z "$GIT_DIR_PATH" ] && GIT_DIR_PATH="${PROJECT_DIR}/.git"

if [ -e "${GIT_DIR_PATH}/index.lock" ]; then
    log WARN "Git index.lock detected. Skipping auto-update."
    exit 0
fi
for marker in MERGE_HEAD rebase-merge rebase-apply CHERRY_PICK_HEAD; do
    if [ -e "${GIT_DIR_PATH}/${marker}" ]; then
        log WARN "Git operation in progress ($marker). Skipping auto-update."
        exit 0
    fi
done

CURRENT_BRANCH="$(git_ branch --show-current 2>/dev/null)"
if [ -z "$CURRENT_BRANCH" ]; then
    log WARN "Detached HEAD. Skipping auto-update."
    exit 0
fi
if [ "$CURRENT_BRANCH" != "$TARGET_BRANCH" ]; then
    log INFO "Active branch '$CURRENT_BRANCH' does not match target '$TARGET_BRANCH'. Auto-update skipped to protect developer branch."
    exit 0
fi

if [ -n "$(git_ status --porcelain 2>/dev/null)" ]; then
    log WARN "Local uncommitted or untracked changes detected on '$CURRENT_BRANCH'. Skipping auto-update to prevent overwriting your work."
    log DEBUG "Modified / untracked files: $(git_ status --porcelain 2>/dev/null | tr '\n' ';')"
    exit 0
fi

if ! git_ remote get-url origin >/dev/null 2>&1; then
    log WARN "Remote 'origin' is not configured. Auto-update skipped."
    exit 0
fi

say "Checking for updates..."
log INFO "Fetching origin $TARGET_BRANCH..."
if ! FETCH_OUT="$(git_ fetch origin "$TARGET_BRANCH" 2>&1)"; then
    log ERROR "Fetch failed: $FETCH_OUT"
    say "Could not check for updates (offline?) - continuing without updating."
    exit 1
fi

LOCAL_HEAD="$(git_ rev-parse HEAD 2>/dev/null)"
REMOTE_HEAD="$(git_ rev-parse FETCH_HEAD 2>/dev/null)"
if [ -z "$LOCAL_HEAD" ] || [ -z "$REMOTE_HEAD" ]; then
    log WARN "Could not resolve commit hashes for HEAD or origin/$TARGET_BRANCH."
    exit 1
fi

if [ "$LOCAL_HEAD" = "$REMOTE_HEAD" ]; then
    log INFO "Already up to date (commit $LOCAL_HEAD)."
    say "T-Insider is up to date."
    exit 0
fi

if ! git_ merge-base --is-ancestor HEAD "$REMOTE_HEAD" 2>/dev/null; then
    log WARN "Local branch '$CURRENT_BRANCH' has unpushed commits or has diverged from origin. Skipping auto-update."
    exit 0
fi

say "Downloading latest updates..."
log INFO "Pulling with --ff-only from origin/$TARGET_BRANCH..."
if ! PULL_OUT="$(git_ pull --ff-only origin "$TARGET_BRANCH" 2>&1)"; then
    log ERROR "Pull failed: $PULL_OUT"
    say "Update failed - continuing with the current version."
    exit 1
fi

log INFO "Update applied successfully: $PULL_OUT"
say "Updated successfully."
exit 10
