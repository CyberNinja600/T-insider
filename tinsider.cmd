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
    echo [INFO] Using portable JDK 21 from %LOCAL_JDK_HOME%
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

:: Check and build frontend if needed
where npm >nul 2>&1
if !ERRORLEVEL! equ 0 (
    if not exist "%~dp0frontend\dist" (
        echo [INFO] Building Chromium HTML/CSS frontend...
        cd "%~dp0frontend"
        if not exist "%~dp0frontend\node_modules" call npm install
        call npm run build
        cd "%~dp0"
    )
)

echo [INFO] Executing headless backend via Maven Wrapper...

:: Terminate any stale backend process on port 8765 to ensure latest code is running
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8765 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1

:: Start backend in background using Maven Wrapper
start "T-Insider Backend Daemon" /B cmd.exe /c ""%~dp0mvnw.cmd" compile exec:java > "%~dp0logs\backend.log" 2>&1"

:: Wait up to 25 seconds for backend port 8765 to become available
echo [INFO] Waiting for backend server on http://localhost:8765...
powershell -NoProfile -Command "$start = Get-Date; while (((Get-Date) - $start).TotalSeconds -lt 25) { try { $t = New-Object System.Net.Sockets.TcpClient; $t.Connect('127.0.0.1', 8765); $t.Close(); exit 0 } catch { Start-Sleep -Milliseconds 400 } }; exit 1"

:LAUNCH_CHROMIUM
if defined TINSIDER_LOADER_PROGRESS_FILE powershell -NoProfile -Command "[System.IO.File]::WriteAllText($env:TINSIDER_LOADER_PROGRESS_FILE, '100|Ready')"
echo [INFO] Launching Chromium UI...

:: 1. If electron installed, launch via electron
if exist "%~dp0node_modules\electron" (
    start "" npx electron "%~dp0electron\main.cjs"
    goto :RUN_APP_COMPLETE
)

:: 2. Launch in Edge App Mode (Chromium)
where msedge >nul 2>&1
if %ERRORLEVEL% equ 0 (
    start msedge.exe --app="http://localhost:8765" --window-size=1320,840
    goto :RUN_APP_COMPLETE
)

:: 3. Launch in Chrome App Mode (Chromium)
where chrome >nul 2>&1
if %ERRORLEVEL% equ 0 (
    start chrome.exe --app="http://localhost:8765" --window-size=1320,840
    goto :RUN_APP_COMPLETE
)

:: 4. Fallback to default browser
start http://localhost:8765

:RUN_APP_COMPLETE
exit /b 0

