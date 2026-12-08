Add-Type -AssemblyName PresentationFramework
Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName WindowsBase

$MutexName = "Local\TInsiderSingleInstance"
$script:SingleInstanceMutex = [System.Threading.Mutex]::new($false, $MutexName)
try {
    $script:OwnsSingleInstanceMutex = $script:SingleInstanceMutex.WaitOne(0)
}
catch [System.Threading.AbandonedMutexException] {
    $script:OwnsSingleInstanceMutex = $true
}

if (-not $script:OwnsSingleInstanceMutex) {
    [System.Windows.MessageBox]::Show(
        "T-Insider is already running.",
        "T-Insider",
        [System.Windows.MessageBoxButton]::OK,
        [System.Windows.MessageBoxImage]::Information
    ) | Out-Null
    $script:SingleInstanceMutex.Dispose()
    exit 0
}

$ScriptDirectory = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Definition }
$ProjectDirectory = Split-Path -Parent $ScriptDirectory
$RunnerPath = Join-Path $ProjectDirectory "tinsider.cmd"
$LogoPath = Join-Path $ScriptDirectory "splash-icon.png"

function Get-PropertiesConfig([string]$FilePath) {
    $config = @{}
    if (Test-Path -LiteralPath $FilePath) {
        Get-Content -LiteralPath $FilePath | ForEach-Object {
            $line = $_.Trim()
            if ($line -and -not $line.StartsWith("#") -and -not $line.StartsWith("!")) {
                $parts = $line -split '=', 2
                if ($parts.Count -ge 1) {
                    $key = $parts[0].Trim()
                    $val = if ($parts.Count -gt 1) { $parts[1].Trim() } else { "" }
                    $config[$key] = $val
                }
            }
        }
    }
    return $config
}

$LauncherConfigPath = Join-Path $ScriptDirectory "launcher.config.properties"
$LauncherConfig = Get-PropertiesConfig $LauncherConfigPath

$LocalConfigPath = Join-Path $ScriptDirectory "launcher.config.local.properties"
if (Test-Path -LiteralPath $LocalConfigPath) {
    $LocalConfig = Get-PropertiesConfig $LocalConfigPath
    foreach ($k in $LocalConfig.Keys) {
        $LauncherConfig[$k] = $LocalConfig[$k]
    }
}

$AutoUpdateEnabled = $false
if ($LauncherConfig.ContainsKey("auto.update.enabled")) {
    $AutoUpdateEnabled = ($LauncherConfig["auto.update.enabled"].Trim() -eq "true")
} elseif ($LauncherConfig.ContainsKey("auto.update")) {
    $AutoUpdateEnabled = ($LauncherConfig["auto.update"].Trim() -eq "true")
}

$TargetBranch = if ($LauncherConfig.ContainsKey("target.branch")) {
    $LauncherConfig["target.branch"].Trim()
} elseif ($LauncherConfig.ContainsKey("production.branch")) {
    $LauncherConfig["production.branch"].Trim()
} else {
    "feature/app-auto-update-test-branch"
}

$UpdateScriptPath = Join-Path $ProjectDirectory "update\auto-update.ps1"

$Version = if ($LauncherConfig.ContainsKey("version")) {
    $LauncherConfig["version"]
} elseif ($LauncherConfig.ContainsKey("app.version")) {
    $LauncherConfig["app.version"]
} else {
    $LegacyVersionPath = Join-Path $ScriptDirectory "version.txt"
    if (Test-Path -LiteralPath $LegacyVersionPath) {
        (Get-Content -LiteralPath $LegacyVersionPath -Raw).Trim()
    } else {
        ""
    }
}

$SplashMessage = if ($LauncherConfig.ContainsKey("splash.message")) {
    $LauncherConfig["splash.message"]
} elseif ($LauncherConfig.ContainsKey("message")) {
    $LauncherConfig["message"]
} else {
    "Preparing to start"
}

$ProgressFile = Join-Path ([System.IO.Path]::GetTempPath()) ("tinsider-loader-{0}.progress" -f [guid]::NewGuid())
$ReadyFile = "$ProgressFile.ready"
$UpdateResultFile = "$ProgressFile.update.json"
$script:CurrentProgress = 0
$script:Process = $null
$script:UpdateProcess = $null
$script:Phase = "Init"

[System.IO.File]::WriteAllText($ProgressFile, "0|$SplashMessage", [System.Text.Encoding]::ASCII)
$env:TINSIDER_LOADER_PROGRESS_FILE = $ProgressFile

$Window = New-Object System.Windows.Window
$Window.Width = 520
$Window.Height = 350
$Window.WindowStyle = "None"
$Window.ResizeMode = "NoResize"
$Window.WindowStartupLocation = "CenterScreen"
$Window.ShowInTaskbar = $false
$Window.Topmost = $true
$Window.Background = [System.Windows.Media.Brushes]::White
$Window.AllowsTransparency = $true

$Border = New-Object System.Windows.Controls.Border
$Border.Background = [System.Windows.Media.Brushes]::White
$Border.CornerRadius = New-Object System.Windows.CornerRadius(16)
$Border.Padding = New-Object System.Windows.Thickness(24)

$Shadow = New-Object System.Windows.Media.Effects.DropShadowEffect
$Shadow.BlurRadius = 24
$Shadow.ShadowDepth = 4
$Shadow.Opacity = 0.18
$Border.Effect = $Shadow

$Grid = New-Object System.Windows.Controls.Grid
$LogoRow = New-Object System.Windows.Controls.RowDefinition
$LogoRow.Height = New-Object System.Windows.GridLength(1, [System.Windows.GridUnitType]::Star)
$VersionRow = New-Object System.Windows.Controls.RowDefinition
$VersionRow.Height = [System.Windows.GridLength]::Auto
$TextRow = New-Object System.Windows.Controls.RowDefinition
$TextRow.Height = [System.Windows.GridLength]::Auto
$ProgressRow = New-Object System.Windows.Controls.RowDefinition
$ProgressRow.Height = [System.Windows.GridLength]::Auto
$Grid.RowDefinitions.Add($LogoRow)
$Grid.RowDefinitions.Add($VersionRow)
$Grid.RowDefinitions.Add($TextRow)
$Grid.RowDefinitions.Add($ProgressRow)

if (Test-Path $LogoPath) {
    $Image = New-Object System.Windows.Controls.Image
    $Image.Source = New-Object System.Windows.Media.Imaging.BitmapImage([Uri]::new($LogoPath))
    $Image.Width = 280
    $Image.Height = 190
    $Image.Stretch = "Uniform"
    $Image.HorizontalAlignment = "Center"
    $Image.VerticalAlignment = "Center"
    [System.Windows.Controls.Grid]::SetRow($Image, 0)
    $Grid.Children.Add($Image) | Out-Null
}

$VersionText = New-Object System.Windows.Controls.TextBlock
$VersionText.Text = $Version
$VersionText.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
$VersionText.FontSize = 12
$VersionText.Foreground = New-Object System.Windows.Media.SolidColorBrush(
    [System.Windows.Media.Color]::FromRgb(15, 54, 125)
)
$VersionText.HorizontalAlignment = "Center"
$VersionText.Margin = New-Object System.Windows.Thickness(0, 0, 0, 7)
[System.Windows.Controls.Grid]::SetRow($VersionText, 1)
$Grid.Children.Add($VersionText) | Out-Null

$LoadingText = New-Object System.Windows.Controls.TextBlock
$LoadingText.Text = $SplashMessage
$LoadingText.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
$LoadingText.FontSize = 15
$LoadingText.FontWeight = "SemiBold"
$LoadingText.Foreground = New-Object System.Windows.Media.SolidColorBrush(
    [System.Windows.Media.Color]::FromRgb(15, 54, 125)
)
$LoadingText.HorizontalAlignment = "Center"
$LoadingText.Margin = New-Object System.Windows.Thickness(0, 0, 0, 12)
[System.Windows.Controls.Grid]::SetRow($LoadingText, 2)
$Grid.Children.Add($LoadingText) | Out-Null

$ProgressStack = New-Object System.Windows.Controls.StackPanel
$ProgressStack.HorizontalAlignment = "Center"
$ProgressBackground = New-Object System.Windows.Controls.Border
$ProgressBackground.Width = 300
$ProgressBackground.Height = 6
$ProgressBackground.Background = New-Object System.Windows.Media.SolidColorBrush(
    [System.Windows.Media.Color]::FromRgb(235, 238, 245)
)
$ProgressBackground.CornerRadius = New-Object System.Windows.CornerRadius(3)

$Progress = New-Object System.Windows.Controls.Border
$Progress.Width = 0
$Progress.Height = 6
$Progress.Background = New-Object System.Windows.Media.SolidColorBrush(
    [System.Windows.Media.Color]::FromRgb(255, 174, 0)
)
$Progress.CornerRadius = New-Object System.Windows.CornerRadius(3)
$Progress.HorizontalAlignment = "Left"
$ProgressBackground.Child = $Progress
$ProgressStack.Children.Add($ProgressBackground) | Out-Null

$PercentageText = New-Object System.Windows.Controls.TextBlock
$PercentageText.Text = "0%"
$PercentageText.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
$PercentageText.FontSize = 12
$PercentageText.Foreground = New-Object System.Windows.Media.SolidColorBrush(
    [System.Windows.Media.Color]::FromRgb(90, 100, 115)
)
$PercentageText.HorizontalAlignment = "Center"
$PercentageText.Margin = New-Object System.Windows.Thickness(0, 7, 0, 0)
$ProgressStack.Children.Add($PercentageText) | Out-Null
[System.Windows.Controls.Grid]::SetRow($ProgressStack, 3)
$Grid.Children.Add($ProgressStack) | Out-Null

$Border.Child = $Grid
$Window.Content = $Border

# ---------------------------------------------------------------------------
# Node.js requirement (Electron shell + frontend build need Node.js 18+)
# ---------------------------------------------------------------------------
$NodeDownloadUrl = "https://nodejs.org/en/download"

function Update-SessionPath {
    # Pick up a Node.js installed after this splash started, so the user does not have to restart T-Insider
    $machine = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $user = [Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = (@($machine, $user) | Where-Object { $_ }) -join ";"
}

function Test-NodeRequired {
    # Node is only needed to install dependencies / build the UI; skip the check when everything is already in place
    return (-not (Test-Path -LiteralPath (Join-Path $ProjectDirectory "node_modules\electron\dist\electron.exe"))) -or
        (-not (Test-Path -LiteralPath (Join-Path $ProjectDirectory "frontend\node_modules"))) -or
        (-not (Test-Path -LiteralPath (Join-Path $ProjectDirectory "frontend\dist\index.html"))) -or
        (Test-FrontendOutdated)
}

function Test-FrontendOutdated {
    # The UI is rebuilt after an update: true when the code (git HEAD) changed since the last frontend build
    try {
        if (-not (Test-Path -LiteralPath (Join-Path $ProjectDirectory ".git"))) { return $false }
        if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) { return $false }
        $current = (& git.exe -C $ProjectDirectory rev-parse HEAD 2>$null | Select-Object -First 1)
        if (-not $current) { return $false }
        $stampPath = Join-Path $ProjectDirectory "frontend\dist\.build-commit"
        if (-not (Test-Path -LiteralPath $stampPath)) { return $true }
        $built = (Get-Content -LiteralPath $stampPath -TotalCount 1)
        return ($built.Trim() -ne $current.Trim())
    }
    catch { return $false }
}

function Test-NodeAvailable {
    Update-SessionPath
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { return $false }
    $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $nodeCmd) { return $false }
    try {
        $versionText = (& $nodeCmd.Source --version 2>$null | Select-Object -First 1)
        if ($versionText -match '^v(\d+)') { return ([int]$Matches[1] -ge 18) }
    }
    catch { }
    return $false
}

$NodePanel = New-Object System.Windows.Controls.StackPanel
$NodePanel.Visibility = "Collapsed"
$NodePanel.HorizontalAlignment = "Stretch"
[System.Windows.Controls.Grid]::SetRow($NodePanel, 2)
[System.Windows.Controls.Grid]::SetRowSpan($NodePanel, 2)

$NodeTitle = New-Object System.Windows.Controls.TextBlock
$NodeTitle.Text = "Node.js is required"
$NodeTitle.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
$NodeTitle.FontSize = 16
$NodeTitle.FontWeight = "SemiBold"
$NodeTitle.Foreground = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Color]::FromRgb(15, 54, 125))
$NodeTitle.HorizontalAlignment = "Center"
$NodeTitle.Margin = New-Object System.Windows.Thickness(0, 0, 0, 8)
$NodePanel.Children.Add($NodeTitle) | Out-Null

$NodeBody = New-Object System.Windows.Controls.TextBlock
$NodeBody.Text = "T-Insider needs Node.js 18 or newer to set up its desktop app, and it was not found on this computer.`n`n1.  Click 'Download Node.js' and install the LTS version (the default options are fine).`n2.  Come back here and click 'Check Again'. No restart is needed.`n`nOr, from a terminal:  winget install OpenJS.NodeJS.LTS"
$NodeBody.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
$NodeBody.FontSize = 12
$NodeBody.TextWrapping = "Wrap"
$NodeBody.Foreground = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Color]::FromRgb(60, 70, 85))
$NodeBody.Margin = New-Object System.Windows.Thickness(8, 0, 8, 12)
$NodePanel.Children.Add($NodeBody) | Out-Null

$NodeStatus = New-Object System.Windows.Controls.TextBlock
$NodeStatus.Text = ""
$NodeStatus.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
$NodeStatus.FontSize = 12
$NodeStatus.Foreground = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Color]::FromRgb(190, 50, 50))
$NodeStatus.HorizontalAlignment = "Center"
$NodeStatus.Margin = New-Object System.Windows.Thickness(0, 0, 0, 8)
$NodePanel.Children.Add($NodeStatus) | Out-Null

$NodeButtons = New-Object System.Windows.Controls.StackPanel
$NodeButtons.Orientation = "Horizontal"
$NodeButtons.HorizontalAlignment = "Center"

function New-SplashButton([string]$Text, [bool]$Primary) {
    $b = New-Object System.Windows.Controls.Button
    $b.Content = $Text
    $b.FontFamily = New-Object System.Windows.Media.FontFamily("Segoe UI")
    $b.FontSize = 12
    $b.Padding = New-Object System.Windows.Thickness(14, 6, 14, 6)
    $b.Margin = New-Object System.Windows.Thickness(5, 0, 5, 0)
    $b.Cursor = [System.Windows.Input.Cursors]::Hand
    if ($Primary) {
        $b.Background = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Color]::FromRgb(255, 174, 0))
        $b.Foreground = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Color]::FromRgb(15, 54, 125))
        $b.FontWeight = "SemiBold"
    }
    return $b
}

$NodeDownloadButton = New-SplashButton "Download Node.js" $true
$NodeCheckButton = New-SplashButton "Check Again" $false
$NodeExitButton = New-SplashButton "Exit" $false
$NodeButtons.Children.Add($NodeDownloadButton) | Out-Null
$NodeButtons.Children.Add($NodeCheckButton) | Out-Null
$NodeButtons.Children.Add($NodeExitButton) | Out-Null
$NodePanel.Children.Add($NodeButtons) | Out-Null
$Grid.Children.Add($NodePanel) | Out-Null

$script:ShowNodePanel = {
    $script:Phase = "NodeMissing"
    $LoadingText.Visibility = "Collapsed"
    $ProgressStack.Visibility = "Collapsed"
    $VersionText.Visibility = "Collapsed"
    if ($Image) { $Image.Height = 90; $Image.Width = 160 }
    $NodePanel.Visibility = "Visible"
    $Window.Height = 470
    $Window.Top = [Math]::Max(0, ([System.Windows.SystemParameters]::WorkArea.Height - $Window.Height) / 2)
}

$script:HideNodePanel = {
    $NodePanel.Visibility = "Collapsed"
    $LoadingText.Visibility = "Visible"
    $ProgressStack.Visibility = "Visible"
    $VersionText.Visibility = "Visible"
    if ($Image) { $Image.Height = 190; $Image.Width = 280 }
    $Window.Height = 350
    $Window.Top = [Math]::Max(0, ([System.Windows.SystemParameters]::WorkArea.Height - $Window.Height) / 2)
}

$NodeDownloadButton.Add_Click({
    try { Start-Process $NodeDownloadUrl } catch { $NodeStatus.Text = "Open $NodeDownloadUrl in your browser." }
})
$NodeCheckButton.Add_Click({
    if (Test-NodeAvailable) {
        $NodeStatus.Text = ""
        & $script:HideNodePanel
        & $script:StartAppRunner
    }
    else {
        $NodeStatus.Text = "Node.js still not detected. Finish the installation, then try again."
    }
})
$NodeExitButton.Add_Click({ $Timer.Stop(); $Window.Close() })

$script:StartAppRunner = {
    $script:Phase = "Running"
    if ((Test-NodeRequired) -and -not (Test-NodeAvailable)) {
        & $script:ShowNodePanel
        return
    }
    try {
        $Arguments = '/d /c ""{0}" -preloader"' -f $RunnerPath
        $script:Process = Start-Process -FilePath $env:ComSpec -ArgumentList $Arguments -WorkingDirectory $ProjectDirectory -WindowStyle Hidden -PassThru
    }
    catch {
        $Timer.Stop()
        [System.Windows.MessageBox]::Show(
            "Could not start T-Insider.`n`n$($_.Exception.Message)",
            "T-Insider",
            [System.Windows.MessageBoxButton]::OK,
            [System.Windows.MessageBoxImage]::Error
        ) | Out-Null
        $Window.Close()
    }
}

$Timer = New-Object System.Windows.Threading.DispatcherTimer
$Timer.Interval = [TimeSpan]::FromMilliseconds(50)
$Timer.Add_Tick({
    try {
        $ProgressData = [System.IO.File]::ReadAllText($ProgressFile)
        $ProgressParts = $ProgressData -split '\|', 2
        if ($ProgressParts.Count -eq 2) {
            $NextProgress = [Math]::Max(0, [Math]::Min(100, [int]$ProgressParts[0]))
            $script:CurrentProgress = $NextProgress
            $LoadingText.Text = $ProgressParts[1]
            $PercentageText.Text = "$script:CurrentProgress%"
            $Progress.Width = 300 * $script:CurrentProgress / 100
        }
    }
    catch {
    }

    if ($script:Phase -eq "Updating") {
        if ($script:UpdateProcess -and $script:UpdateProcess.HasExited) {
            $script:Phase = "Transitioning"
            if (Test-Path -LiteralPath $UpdateResultFile) {
                try {
                    $jsonText = [System.IO.File]::ReadAllText($UpdateResultFile, [System.Text.Encoding]::UTF8)
                    $updateRes = $jsonText | ConvertFrom-Json
                    if ($updateRes -and $updateRes.Error) {
                        $Timer.Stop()
                        $msg = "Auto-update encountered an issue:`n`n$($updateRes.Error)`n`nT-Insider will start without updating."
                        [System.Windows.MessageBox]::Show(
                            $msg,
                            "T-Insider Auto-Update",
                            [System.Windows.MessageBoxButton]::OK,
                            [System.Windows.MessageBoxImage]::Warning
                        ) | Out-Null
                        $Timer.Start()
                    }
                    if ($updateRes -and $updateRes.Updated) {
                        $RefreshedConfig = Get-PropertiesConfig $LauncherConfigPath
                        if ($RefreshedConfig.ContainsKey("version")) {
                            $VersionText.Text = $RefreshedConfig["version"]
                        }
                    }
                }
                catch {
                }
            }
            elseif ($script:UpdateProcess.ExitCode -ne 0) {
                $Timer.Stop()
                $msg = "Auto-update process exited unexpectedly (Exit code: $($script:UpdateProcess.ExitCode)).`nCheck logs\update.log for details.`n`nT-Insider will start without updating."
                [System.Windows.MessageBox]::Show(
                    $msg,
                    "T-Insider Auto-Update",
                    [System.Windows.MessageBoxButton]::OK,
                    [System.Windows.MessageBoxImage]::Warning
                ) | Out-Null
                $Timer.Start()
            }
            & $script:StartAppRunner
        }
    }
    elseif ($script:Phase -eq "Running") {
        if (Test-Path $ReadyFile) {
            $Timer.Stop()
            $Window.Close()
        }
        elseif ($script:Process -and $script:Process.HasExited) {
            $Timer.Stop()
            $LogPath = Join-Path $ProjectDirectory "logs\start.log"
            $LogTail = ""
            if (Test-Path $LogPath) {
                $LogTail = (Get-Content -LiteralPath $LogPath -Tail 12) -join "`n"
            }
            $ErrorMessage = "T-Insider could not start. See logs\start.log for details."
            if (-not [string]::IsNullOrWhiteSpace($LogTail)) {
                $ErrorMessage += "`n`n$LogTail"
            }
            [System.Windows.MessageBox]::Show(
                $ErrorMessage,
                "T-Insider",
                [System.Windows.MessageBoxButton]::OK,
                [System.Windows.MessageBoxImage]::Error
            ) | Out-Null
            $Window.Close()
        }
    }
})

$Window.Add_ContentRendered({
    $Timer.Start()
    if ($AutoUpdateEnabled -and (Test-Path -LiteralPath $UpdateScriptPath)) {
        $script:Phase = "Updating"
        try {
            $UpdateArgs = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}" -ProjectDirectory "{1}" -TargetBranch "{2}" -ProgressFile "{3}" -ResultFile "{4}"' -f $UpdateScriptPath, $ProjectDirectory, $TargetBranch, $ProgressFile, $UpdateResultFile
            $script:UpdateProcess = Start-Process -FilePath "powershell.exe" -ArgumentList $UpdateArgs -WorkingDirectory $ProjectDirectory -WindowStyle Hidden -PassThru
        }
        catch {
            & $script:StartAppRunner
        }
    }
    else {
        & $script:StartAppRunner
    }
})

$Window.ShowDialog() | Out-Null
if ($script:UpdateProcess -and -not $script:UpdateProcess.HasExited) {
    try { $script:UpdateProcess.WaitForExit(3000) } catch {}
}
if ($script:Process -and -not $script:Process.HasExited) {
    $script:Process.WaitForExit()
}
Remove-Item $ProgressFile, $ReadyFile, $UpdateResultFile -Force -ErrorAction SilentlyContinue
$script:SingleInstanceMutex.ReleaseMutex()
$script:SingleInstanceMutex.Dispose()