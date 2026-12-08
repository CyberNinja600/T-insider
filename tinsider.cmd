@echo off
setlocal enabledelayedexpansion

if "%1"=="-preloader" goto :START_APP
if "%1"=="-show" goto :START_APP
if "%1"=="-hidden" goto :START_APP

start "" powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0splash\splash-launcher.ps1"
exit /b 0

set "PORTABLE_JDK_DIR=%~dp0.jdks"
set "LOCAL_JDK_HOME=%PORTABLE_JDK_DIR%\jdk-21"

set "HAS_JAVA=0"

:: Check if local portable JDK is valid
if exist "%LOCAL_JDK_HOME%\bin\java.exe" (
    "%LOCAL_JDK_HOME%\bin\java.exe" -version >nul 2>&1
    if !ERRORLEVEL! equ 0 set "HAS_JAVA=1"
)

:: Check if system java is valid (JDK 21+)
if !HAS_JAVA! equ 0 (
    where java >nul 2>&1
    if !ERRORLEVEL! equ 0 (
        java -version 2>&1 | findstr /R "version..2[1-9] version..[3-9][0-9]" >nul
        if !ERRORLEVEL! equ 0 set "HAS_JAVA=1"
    )
)

if !HAS_JAVA! equ 1 (
    :: Relaunch itself hidden using PowerShell because we already have Java
    powershell -NoProfile -WindowStyle Hidden -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~f0\"\" -hidden' -WindowStyle Hidden"
    exit /b
)

:START_APP
title T-Insider App Runner

:: Self-heal the Windows shortcuts (.lnk) to ensure the custom program icon and paths are always valid in both the project root and on the Desktop
powershell -NoProfile -Command "$w=New-Object -ComObject WScript.Shell; foreach($p in @('%~dp0T-Insider.lnk', [System.IO.Path]::Combine($w.SpecialFolders.Item('Desktop'), 'T-Insider.lnk'))) { $s=$w.CreateShortcut($p); $s.TargetPath='%~dp0tinsider.cmd'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0src\main\resources\t-insider.ico'; $s.Save() }" >nul 2>&1

echo =======================================================
echo     Starting T-Insider Build ^& Execution
echo =======================================================
echo.

cd /d "%~dp0"

set "PORTABLE_JDK_DIR=%~dp0.jdks"
set "LOCAL_JDK_HOME=%PORTABLE_JDK_DIR%\jdk-21"

:: Check if local portable JDK is already set up and valid
if not exist "%LOCAL_JDK_HOME%\bin\java.exe" goto :CHECK_SYSTEM_JAVA

"%LOCAL_JDK_HOME%\bin\java.exe" -version 2>&1 | findstr /R "version..2[1-9] version..[3-9][0-9]" >nul
if !ERRORLEVEL! equ 0 (
    echo [INFO] Using portable JDK 21 from the .jdks folder
    set "JAVA_HOME=%LOCAL_JDK_HOME%"
    set "PATH=%LOCAL_JDK_HOME%\bin;%PATH%"
    goto :RUN_APP
) else (
    echo [WARN] Found existing but invalid JDK directory. Cleaning up...
    rmdir /s /q "%LOCAL_JDK_HOME%"
)

:CHECK_SYSTEM_JAVA
:: Check if system java is valid (JDK 21+)
where java >nul 2>&1
if !ERRORLEVEL! neq 0 goto :DOWNLOAD_JDK

java -version 2>&1 | findstr /R "version..2[1-9] version..[3-9][0-9]" >nul
if !ERRORLEVEL! equ 0 (
    echo [INFO] Compatible system Java 21+ detected.
    goto :RUN_APP
)

:DOWNLOAD_JDK
:: Download and extract portable JDK 21
echo [INFO] No compatible Java 21+ detected. Automating setup...
echo [INFO] Downloading a self-contained portable JDK 21 (Eclipse Temurin) to run the application...
echo [INFO] This ensures the app runs perfectly without requiring any installation or configuration!
echo.

if not exist "%PORTABLE_JDK_DIR%" mkdir "%PORTABLE_JDK_DIR%"

if not exist "%~dp0logs" mkdir "%~dp0logs"
:: The Electron dependencies are installed after the JDK, so let the JDK phase share the splash progress bar
if not exist "%~dp0node_modules\electron\dist\electron.exe" set "TINSIDER_PROGRESS_SPLIT=1"
if defined TINSIDER_LOADER_PROGRESS_FILE (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0splash\splash-download-jdk.ps1" -DestinationRoot "%PORTABLE_JDK_DIR%" > "%~dp0logs\start.log" 2>&1
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0splash\splash-download-jdk.ps1" -DestinationRoot "%PORTABLE_JDK_DIR%"
)

if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to download or configure portable JDK.
    echo Please make sure you have internet access and try again.
    if "%1"=="-preloader" exit /b 1
    pause
    exit /b 1
)

echo [INFO] Portable JDK 21 installed successfully!
set "JAVA_HOME=%LOCAL_JDK_HOME%"
set "PATH=%LOCAL_JDK_HOME%\bin;%PATH%"

if not "%1"=="-show" if not "%1"=="-preloader" (
    echo [INFO] Hiding console and launching application...
    powershell -NoProfile -WindowStyle Hidden -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~f0\"\" -hidden' -WindowStyle Hidden"
    exit /b
)

:RUN_APP
if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "[System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE, '85|Starting application')"
if not exist "%~dp0logs" mkdir "%~dp0logs"

:: Node.js is required for the Electron desktop shell and the frontend build
:: Work out whether the UI must be (re)built: first run, or the code changed since the last build (auto-update / git pull)
set "NEED_BUILD=0"
set "NEED_DEPS=0"
set "CUR_COMMIT="
set "BUILT_COMMIT="
set "STAMP_FILE=%~dp0frontend\dist\.build-commit"
where git >nul 2>&1
if !ERRORLEVEL! equ 0 if exist "%~dp0.git" (
    for /f %%H in ('git -C "%~dp0." rev-parse HEAD 2^>nul') do set "CUR_COMMIT=%%H"
)
if not exist "%~dp0frontend\dist\index.html" set "NEED_BUILD=1"
if defined CUR_COMMIT (
    if exist "%STAMP_FILE%" set /p BUILT_COMMIT=<"%STAMP_FILE%"
    if not "!BUILT_COMMIT!"=="!CUR_COMMIT!" set "NEED_BUILD=1"
)
:: Reinstall npm packages only when a package manifest changed since the last build
if "!NEED_BUILD!"=="1" if defined BUILT_COMMIT (
    git -C "%~dp0." diff --quiet !BUILT_COMMIT! !CUR_COMMIT! -- package.json package-lock.json frontend/package.json frontend/package-lock.json >nul 2>&1
    if !ERRORLEVEL! neq 0 set "NEED_DEPS=1"
)

set "NEED_NODE=0"
if not exist "%~dp0node_modules\electron\dist\electron.exe" set "NEED_NODE=1"
if not exist "%~dp0frontend\node_modules" set "NEED_NODE=1"
if "!NEED_BUILD!"=="1" set "NEED_NODE=1"
if "!NEED_DEPS!"=="1" set "NEED_NODE=1"
if "!NEED_NODE!"=="0" goto :NODE_OK
where npm >nul 2>&1
if !ERRORLEVEL! neq 0 (
    echo [ERROR] Node.js / npm was not found. T-Insider needs Node.js 18+ to run its desktop app.
    echo         Install it from https://nodejs.org and start T-Insider again.
    if "%1"=="-preloader" exit /b 1
    pause
    exit /b 1
)

:NODE_OK
:: Install Electron + frontend dependencies on first run (or after node_modules was deleted)
if not exist "%~dp0node_modules\electron\dist\electron.exe" (
    echo [INFO] Installing desktop app dependencies - first run, this can take a few minutes...
    cd /d "%~dp0"
    if defined TINSIDER_LOADER_PROGRESS_FILE (
        :: Install while reporting download progress to the splash screen
        set "DEPS_START=0"
        if "!TINSIDER_PROGRESS_SPLIT!"=="1" set "DEPS_START=38"
        powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0splash\splash-install-deps.ps1" -ProjectRoot "%~dp0." -StartPercent !DEPS_START! -EndPercent 84 >> "%~dp0logs\npm-install.log" 2>&1
    ) else (
        call npm install >> "%~dp0logs\npm-install.log" 2>&1
    )
)
:: Package manifests changed in an update: refresh the npm packages
if "!NEED_DEPS!"=="1" (
    echo [INFO] Updating dependencies...
    if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "[System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE, '86|Updating dependencies')"
    cd /d "%~dp0"
    call npm install >> "%~dp0logs\npm-install.log" 2>&1
)
if not exist "%~dp0frontend\node_modules" (
    echo [INFO] Installing frontend dependencies...
    cd /d "%~dp0frontend"
    call npm install >> "%~dp0logs\npm-install.log" 2>&1
    cd /d "%~dp0"
)

:: npm's Electron postinstall can finish without extracting electron.exe (stalled unzip, interrupted install).
:: Verify it and recover from the Electron download cache / a retry of Electron's own installer.
if not exist "%~dp0node_modules\electron\dist\electron.exe" if exist "%~dp0node_modules\electron\package.json" (
    echo [INFO] Electron runtime is missing - trying to repair it...
    if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "[System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE, '85|Preparing desktop runtime')"
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0splash\ensure-electron.ps1" -ProjectRoot "%~dp0." >> "%~dp0logs\npm-install.log" 2>&1
)

:: Build the frontend on first run and after every update (code changed since the last build)
if "!NEED_BUILD!"=="1" (
    echo [INFO] Building frontend...
    if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "[System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE, '90|Building the interface')"
    cd /d "%~dp0frontend"
    call npm run build >> "%~dp0logs\npm-build.log" 2>&1
    set "BUILD_RESULT=!ERRORLEVEL!"
    cd /d "%~dp0"
    :: Remember which commit this build belongs to, only when the build succeeded
    if "!BUILD_RESULT!"=="0" if defined CUR_COMMIT if exist "%~dp0frontend\dist\index.html" >"%STAMP_FILE%" echo !CUR_COMMIT!
    if not "!BUILD_RESULT!"=="0" echo [WARN] Frontend build failed - see logs\npm-build.log
)

echo [INFO] Executing headless backend via Maven Wrapper...

:: Terminate any stale backend process on port 8765 to ensure latest code is running
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8765 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1

:: Start backend in background using Maven Wrapper
start "T-Insider Backend Daemon" /B cmd.exe /c ""%~dp0mvnw.cmd" compile exec:java > "%~dp0logs\backend.log" 2>&1"

:: Wait up to 25 seconds for backend port 8765 to become available
echo [INFO] Waiting for backend server on http://localhost:8765...
powershell -NoProfile -Command "$start = Get-Date; while (((Get-Date) - $start).TotalSeconds -lt 25) { try { $t = New-Object System.Net.Sockets.TcpClient; $t.Connect('127.0.0.1', 8765); $t.Close(); exit 0 } catch { Start-Sleep -Milliseconds 400 } }; exit 1"

:LAUNCH_ELECTRON
if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "[System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE, '100|Ready')"
echo [INFO] Launching T-Insider desktop app...

:: Always run inside the Electron app. There is intentionally NO browser fallback:
:: the backend is also reachable at http://localhost:8765 for anyone who opens that link manually.
if exist "%~dp0node_modules\electron\dist\electron.exe" (
    start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0electron\main.cjs"
    goto :RUN_APP_COMPLETE
)

echo [ERROR] The Electron desktop runtime is not installed - npm install may have failed.
echo         See logs\npm-install.log, fix the problem and start T-Insider again.
echo         If you use a very new Node.js version, installing a Node.js LTS release (18 - 22) also helps.
echo         The backend is running; you can still open http://localhost:8765 in a browser manually.
if "%1"=="-preloader" exit /b 1
pause
exit /b 1

:RUN_APP_COMPLETE
:: Tell the splash screen the UI has been launched so it closes (the old JavaFX app used to do this)
if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "Start-Sleep -Milliseconds 800; [System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE + '.ready', 'ready')"
exit /b 0
