param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot,
    [int]$StartPercent = 0,
    [int]$EndPercent = 84
)

# Runs "npm install" for the Electron shell (its postinstall also installs the frontend) and reports a
# download/extract progress estimate to the splash screen through TINSIDER_LOADER_PROGRESS_FILE.
# npm has no machine readable progress, so progress is estimated from how much has been written to
# node_modules, frontend\node_modules and Electron's download cache.

$ErrorActionPreference = "Stop"

$ProgressFile = $env:TINSIDER_LOADER_PROGRESS_FILE
$LogsDir = Join-Path $ProjectRoot "logs"
[System.IO.Directory]::CreateDirectory($LogsDir) | Out-Null
$OutLog = Join-Path $LogsDir "npm-install.out.log"
$ErrLog = Join-Path $LogsDir "npm-install.err.log"

# Rough total size (MB) of everything a fresh install writes: node_modules + frontend\node_modules + Electron zip.
$ExpectedBytes = [int64](480 * 1MB)

function Set-LoaderProgress([int]$Percent, [string]$Message) {
    if (-not [string]::IsNullOrWhiteSpace($ProgressFile)) {
        # The splash screen reads this file concurrently; ignore transient sharing violations.
        try { [System.IO.File]::WriteAllText($ProgressFile, "$Percent|$Message", [System.Text.Encoding]::ASCII) } catch { }
    }
}

function Get-DirectoryBytes([string]$Path) {
    $Total = [int64]0
    if (-not (Test-Path -LiteralPath $Path)) { return $Total }
    try {
        foreach ($File in [System.IO.Directory]::EnumerateFiles($Path, "*", [System.IO.SearchOption]::AllDirectories)) {
            try { $Total += [System.IO.FileInfo]::new($File).Length } catch { }
        }
    }
    catch { }
    return $Total
}

$NodeModules = Join-Path $ProjectRoot "node_modules"
$FrontendModules = Join-Path $ProjectRoot "frontend\node_modules"
$ElectronCache = if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "electron\Cache" } else { "" }
$CacheBaseline = if ($ElectronCache) { Get-DirectoryBytes $ElectronCache } else { [int64]0 }

$Npm = (Get-Command npm.cmd -ErrorAction Stop).Source
Set-LoaderProgress $StartPercent "Downloading app dependencies (0%)"
Write-Host "[INFO] Running npm install in $ProjectRoot"

$Process = Start-Process -FilePath $Npm -ArgumentList "install" -WorkingDirectory $ProjectRoot `
    -WindowStyle Hidden -PassThru -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog

# Touch the handle so ExitCode is readable after the process exits (Windows PowerShell 5.1 quirk)
$null = $Process.Handle

$LastPercent = -1
while (-not $Process.HasExited) {
    $Written = (Get-DirectoryBytes $NodeModules) + (Get-DirectoryBytes $FrontendModules)
    if ($ElectronCache) {
        $Written += [Math]::Max([int64]0, (Get-DirectoryBytes $ElectronCache) - $CacheBaseline)
    }
    # Never reach 100% until npm has really finished
    $Fraction = [Math]::Min(0.97, [double]$Written / [double]$ExpectedBytes)
    $DownloadPercent = [int][Math]::Floor($Fraction * 100)
    $Percent = [int]($StartPercent + [Math]::Floor(($EndPercent - $StartPercent) * $Fraction))
    if ($DownloadPercent -ne $LastPercent) {
        Set-LoaderProgress $Percent "Downloading app dependencies ($DownloadPercent%)"
        $LastPercent = $DownloadPercent
    }
    Start-Sleep -Milliseconds 700
}

$Process.WaitForExit()
if ($Process.ExitCode -ne 0) {
    Write-Host "[ERROR] npm install failed with exit code $($Process.ExitCode). See $ErrLog"
    exit 1
}

Set-LoaderProgress $EndPercent "Dependencies installed (100%)"
exit 0
