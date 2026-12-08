param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot,
    [int]$InstallTimeoutSeconds = 240
)

# Makes sure node_modules\electron\dist\electron.exe exists after "npm install".
# npm's Electron postinstall can end without extracting the binary (stalled unzip, interrupted run, blocked script).
# Recovery order:
#   1. unpack the matching, already downloaded Electron zip from the Electron cache (version + CPU architecture must match)
#   2. re-run Electron's own install script (with a timeout) and try step 1 again
# Exit code 0 = electron.exe is present, 1 = it could not be created (details are written to the console / log).

$ErrorActionPreference = "Stop"

$ElectronDir = Join-Path $ProjectRoot "node_modules\electron"
$DistDir = Join-Path $ElectronDir "dist"
$ElectronExe = Join-Path $DistDir "electron.exe"
$PathTxt = Join-Path $ElectronDir "path.txt"

if (Test-Path -LiteralPath $ElectronExe) { exit 0 }

$PackageJson = Join-Path $ElectronDir "package.json"
if (-not (Test-Path -LiteralPath $PackageJson)) {
    Write-Host "[ERROR] The 'electron' npm package is not installed (npm install did not complete)."
    exit 1
}

$Version = (Get-Content -LiteralPath $PackageJson -Raw | ConvertFrom-Json).version
$Arch = switch ($env:PROCESSOR_ARCHITECTURE) {
    "ARM64" { "arm64" }
    "x86" { if ($env:PROCESSOR_ARCHITEW6432) { "x64" } else { "ia32" } }
    default { "x64" }
}
$ZipName = "electron-v$Version-win32-$Arch.zip"
Write-Host "[INFO] electron.exe is missing; looking for $ZipName"

$CacheRoots = @()
if ($env:ELECTRON_CACHE) { $CacheRoots += $env:ELECTRON_CACHE }
if ($env:LOCALAPPDATA) { $CacheRoots += (Join-Path $env:LOCALAPPDATA "electron\Cache") }

function Find-CachedZip {
    foreach ($Root in $CacheRoots) {
        if (-not (Test-Path -LiteralPath $Root)) { continue }
        $Zip = Get-ChildItem -LiteralPath $Root -Filter $ZipName -Recurse -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Length -gt 10MB } | Select-Object -First 1
        if ($Zip) { return $Zip }
    }
    return $null
}

function Expand-ElectronZip($Zip) {
    Write-Host "[INFO] Unpacking $($Zip.FullName)"
    if (Test-Path -LiteralPath $DistDir) { Remove-Item -LiteralPath $DistDir -Recurse -Force -ErrorAction SilentlyContinue }
    New-Item -ItemType Directory -Force -Path $DistDir | Out-Null
    Expand-Archive -LiteralPath $Zip.FullName -DestinationPath $DistDir -Force
    [System.IO.File]::WriteAllText($PathTxt, "electron.exe", [System.Text.Encoding]::ASCII)
}

try {
    $Zip = Find-CachedZip
    if ($Zip) { Expand-ElectronZip $Zip }

    if (-not (Test-Path -LiteralPath $ElectronExe)) {
        $Node = Get-Command node.exe -ErrorAction SilentlyContinue
        $InstallScript = Join-Path $ElectronDir "install.js"
        if ($Node -and (Test-Path -LiteralPath $InstallScript)) {
            Write-Host "[INFO] Re-running Electron's install script (timeout ${InstallTimeoutSeconds}s)..."
            $Proc = Start-Process -FilePath $Node.Source -ArgumentList ('"{0}"' -f $InstallScript) -WorkingDirectory $ElectronDir -WindowStyle Hidden -PassThru
            if (-not $Proc.WaitForExit($InstallTimeoutSeconds * 1000)) {
                Write-Host "[WARN] Electron's install script did not finish in time; stopping it."
                try { Stop-Process -Id $Proc.Id -Force } catch { }
            }
        }
        if (-not (Test-Path -LiteralPath $ElectronExe)) {
            $Zip = Find-CachedZip
            if ($Zip) { Expand-ElectronZip $Zip }
        }
    }
}
catch {
    Write-Host "[ERROR] $($_.Exception.Message)"
}

if (Test-Path -LiteralPath $ElectronExe) {
    Write-Host "[INFO] Electron runtime is ready."
    exit 0
}
Write-Host "[ERROR] Could not create $ElectronExe (Electron v$Version, $Arch)."
exit 1
