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

# Testing aid: set TINSIDER_SIMULATE_NO_NODE=1 to preview the "Node.js is required" panel without uninstalling Node.js
$SimulateNoNode = ($env:TINSIDER_SIMULATE_NO_NODE -eq "1")

function Test-NodeRequired {
    if ($SimulateNoNode) { return $true }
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
    if ($SimulateNoNode) { return $false }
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

$UiFont = New-Object System.Windows.Media.FontFamily("Segoe UI")
$IconFont = New-Object System.Windows.Media.FontFamily("Segoe MDL2 Assets")
$NodeCommand = "winget install OpenJS.NodeJS.LTS"

function New-Brush([byte]$R, [byte]$G, [byte]$B) {
    return New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Color]::FromRgb($R, $G, $B))
}

function New-NodeText([string]$Text, [double]$Size, $Brush) {
    $t = New-Object System.Windows.Controls.TextBlock
    $t.Text = $Text
    $t.FontFamily = $UiFont
    $t.FontSize = $Size
    $t.Foreground = $Brush
    return $t
}

function New-NodeIcon([int]$Code, [double]$Size, $Brush) {
    $t = New-Object System.Windows.Controls.TextBlock
    $t.Text = [string][char]$Code
    $t.FontFamily = $IconFont
    $t.FontSize = $Size
    $t.Foreground = $Brush
    $t.VerticalAlignment = "Center"
    return $t
}

# Cropped copy of the logo (the source PNG has a large blank margin), used by the Node.js panel
$script:FullLogo = if ($Image) { $Image.Source } else { $null }
$script:NodeLogo = $null
if ($script:FullLogo) {
    try {
        $script:NodeLogo = New-Object System.Windows.Media.Imaging.CroppedBitmap($script:FullLogo, (New-Object System.Windows.Int32Rect(8, 68, 248, 112)))
    }
    catch { $script:NodeLogo = $null }
}

$NodePanel = New-Object System.Windows.Controls.StackPanel
$NodePanel.Visibility = "Collapsed"
$NodePanel.HorizontalAlignment = "Stretch"
[System.Windows.Controls.Grid]::SetRow($NodePanel, 2)
[System.Windows.Controls.Grid]::SetRowSpan($NodePanel, 2)

$NodeTitleRow = New-Object System.Windows.Controls.StackPanel
$NodeTitleRow.Orientation = "Horizontal"
$NodeTitleRow.HorizontalAlignment = "Center"
$NodeTitleRow.Margin = New-Object System.Windows.Thickness(0, 4, 0, 8)
$NodeTitleIcon = New-NodeIcon 0xE896 20 (New-Brush 22 163 112)
$NodeTitleIcon.Margin = New-Object System.Windows.Thickness(0, 0, 10, 0)
$NodeTitle = New-NodeText "Node.js is required" 21 (New-Brush 15 54 125)
$NodeTitle.FontWeight = "SemiBold"
$NodeTitleRow.Children.Add($NodeTitleIcon) | Out-Null
$NodeTitleRow.Children.Add($NodeTitle) | Out-Null
$NodePanel.Children.Add($NodeTitleRow) | Out-Null

$NodeBody = New-NodeText "T-Insider needs Node.js 18 or newer to set up its desktop app, and it was not found on this computer." 13 (New-Brush 75 85 105)
$NodeBody.TextWrapping = "Wrap"
$NodeBody.Margin = New-Object System.Windows.Thickness(2, 0, 2, 16)
$NodePanel.Children.Add($NodeBody) | Out-Null

function New-StepCard([int]$Number, [string]$Text) {
    $card = New-Object System.Windows.Controls.Border
    $card.Background = New-Brush 246 248 252
    $card.BorderBrush = New-Brush 222 228 240
    $card.BorderThickness = New-Object System.Windows.Thickness(1)
    $card.CornerRadius = New-Object System.Windows.CornerRadius(8)
    $card.Padding = New-Object System.Windows.Thickness(12, 10, 12, 10)
    $card.Margin = New-Object System.Windows.Thickness(0, 0, 0, 8)

    $row = New-Object System.Windows.Controls.Grid
    $badgeColumn = New-Object System.Windows.Controls.ColumnDefinition
    $badgeColumn.Width = [System.Windows.GridLength]::Auto
    $textColumn = New-Object System.Windows.Controls.ColumnDefinition
    $textColumn.Width = New-Object System.Windows.GridLength(1, [System.Windows.GridUnitType]::Star)
    $row.ColumnDefinitions.Add($badgeColumn)
    $row.ColumnDefinitions.Add($textColumn)

    $badge = New-Object System.Windows.Controls.Border
    $badge.Width = 24
    $badge.Height = 24
    $badge.CornerRadius = New-Object System.Windows.CornerRadius(12)
    $badge.Background = New-Brush 63 63 191
    $badge.VerticalAlignment = "Center"
    $badge.Margin = New-Object System.Windows.Thickness(0, 0, 12, 0)
    $badgeLabel = New-NodeText ([string]$Number) 12 ([System.Windows.Media.Brushes]::White)
    $badgeLabel.FontWeight = "SemiBold"
    $badgeLabel.HorizontalAlignment = "Center"
    $badgeLabel.VerticalAlignment = "Center"
    $badge.Child = $badgeLabel

    $label = New-NodeText $Text 13 (New-Brush 30 40 60)
    $label.TextWrapping = "Wrap"
    $label.VerticalAlignment = "Center"
    [System.Windows.Controls.Grid]::SetColumn($label, 1)

    $row.Children.Add($badge) | Out-Null
    $row.Children.Add($label) | Out-Null
    $card.Child = $row
    return $card
}

$NodePanel.Children.Add((New-StepCard 1 "Click 'Download Node.js' and install the LTS version (the default options are fine).")) | Out-Null
$NodePanel.Children.Add((New-StepCard 2 "Come back here and click 'Check Again'. No restart is needed.")) | Out-Null

$ButtonTemplate = [System.Windows.Markup.XamlReader]::Parse(@'
<ControlTemplate xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" TargetType="Button">
  <Border x:Name="Bd" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="{TemplateBinding BorderThickness}" CornerRadius="8" Padding="{TemplateBinding Padding}">
    <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
  </Border>
  <ControlTemplate.Triggers>
    <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Bd" Property="Opacity" Value="0.85"/></Trigger>
    <Trigger Property="IsPressed" Value="True"><Setter TargetName="Bd" Property="Opacity" Value="0.7"/></Trigger>
  </ControlTemplate.Triggers>
</ControlTemplate>
'@)

$CommandBar = New-Object System.Windows.Controls.Border
$CommandBar.Background = New-Brush 30 34 46
$CommandBar.CornerRadius = New-Object System.Windows.CornerRadius(8)
$CommandBar.Padding = New-Object System.Windows.Thickness(14, 8, 8, 8)
$CommandBar.Margin = New-Object System.Windows.Thickness(0, 2, 0, 14)
$CommandGrid = New-Object System.Windows.Controls.Grid
foreach ($width in @([System.Windows.GridLength]::Auto, (New-Object System.Windows.GridLength(1, [System.Windows.GridUnitType]::Star)), [System.Windows.GridLength]::Auto)) {
    $column = New-Object System.Windows.Controls.ColumnDefinition
    $column.Width = $width
    $CommandGrid.ColumnDefinitions.Add($column)
}
$CommandIcon = New-NodeIcon 0xE756 14 (New-Brush 205 210 225)
$CommandIcon.Margin = New-Object System.Windows.Thickness(0, 0, 10, 0)
$CommandText = New-Object System.Windows.Controls.TextBlock
$CommandText.VerticalAlignment = "Center"
$CommandText.TextWrapping = "Wrap"
$CommandHint = New-Object System.Windows.Documents.Run("Or, from a terminal:  ")
$CommandHint.FontFamily = $UiFont
$CommandHint.FontSize = 12.5
$CommandHint.Foreground = New-Brush 150 158 178
$CommandValue = New-Object System.Windows.Documents.Run($NodeCommand)
$CommandValue.FontFamily = New-Object System.Windows.Media.FontFamily("Consolas")
$CommandValue.FontSize = 13
$CommandValue.Foreground = [System.Windows.Media.Brushes]::White
$CommandText.Inlines.Add($CommandHint)
$CommandText.Inlines.Add($CommandValue)
[System.Windows.Controls.Grid]::SetColumn($CommandText, 1)

$NodeCopyButton = New-Object System.Windows.Controls.Button
$NodeCopyButton.Template = $ButtonTemplate
$NodeCopyButton.Background = [System.Windows.Media.Brushes]::Transparent
$NodeCopyButton.BorderThickness = New-Object System.Windows.Thickness(0)
$NodeCopyButton.Padding = New-Object System.Windows.Thickness(8, 5, 8, 5)
$NodeCopyButton.Cursor = [System.Windows.Input.Cursors]::Hand
$NodeCopyButton.ToolTip = "Copy command"
$NodeCopyButton.Content = New-NodeIcon 0xE8C8 14 (New-Brush 205 210 225)
[System.Windows.Controls.Grid]::SetColumn($NodeCopyButton, 2)

$CommandGrid.Children.Add($CommandIcon) | Out-Null
$CommandGrid.Children.Add($CommandText) | Out-Null
$CommandGrid.Children.Add($NodeCopyButton) | Out-Null
$CommandBar.Child = $CommandGrid
$NodePanel.Children.Add($CommandBar) | Out-Null

$NodeStatus = New-NodeText "" 12 (New-Brush 190 50 50)
$NodeStatus.HorizontalAlignment = "Center"
$NodeStatus.TextWrapping = "Wrap"
$NodeStatus.Margin = New-Object System.Windows.Thickness(0, 0, 0, 10)
$NodeStatus.Visibility = "Collapsed"
$NodePanel.Children.Add($NodeStatus) | Out-Null

function Set-NodeStatus([string]$Text, [bool]$IsError) {
    $NodeStatus.Text = $Text
    $NodeStatus.Foreground = if ($IsError) { New-Brush 190 50 50 } else { New-Brush 22 140 95 }
    $NodeStatus.Visibility = if ($Text) { "Visible" } else { "Collapsed" }
}

function New-SplashButton([string]$Text, [int]$Glyph, [string]$Kind) {
    $b = New-Object System.Windows.Controls.Button
    $b.Template = $ButtonTemplate
    $b.Padding = New-Object System.Windows.Thickness(18, 9, 18, 9)
    $b.Margin = New-Object System.Windows.Thickness(6, 0, 6, 0)
    $b.Cursor = [System.Windows.Input.Cursors]::Hand
    $b.BorderThickness = New-Object System.Windows.Thickness(1)

    switch ($Kind) {
        "primary" {
            $b.Background = New-Object System.Windows.Media.LinearGradientBrush(
                [System.Windows.Media.Color]::FromRgb(255, 178, 36),
                [System.Windows.Media.Color]::FromRgb(247, 140, 0),
                90)
            $b.BorderBrush = New-Brush 240 135 0
            $foreground = [System.Windows.Media.Brushes]::White
        }
        "secondary" {
            $b.Background = New-Brush 232 238 248
            $b.BorderBrush = New-Brush 176 190 215
            $foreground = New-Brush 15 54 125
        }
        default {
            $b.Background = [System.Windows.Media.Brushes]::White
            $b.BorderBrush = New-Brush 210 215 225
            $foreground = New-Brush 30 40 60
        }
    }

    $content = New-Object System.Windows.Controls.StackPanel
    $content.Orientation = "Horizontal"
    if ($Glyph) {
        $icon = New-NodeIcon $Glyph 14 $foreground
        $icon.Margin = New-Object System.Windows.Thickness(0, 0, 8, 0)
        $content.Children.Add($icon) | Out-Null
    }
    $label = New-NodeText $Text 13 $foreground
    $label.FontWeight = "SemiBold"
    $label.VerticalAlignment = "Center"
    $content.Children.Add($label) | Out-Null
    $b.Content = $content
    return $b
}

$NodeButtons = New-Object System.Windows.Controls.StackPanel
$NodeButtons.Orientation = "Horizontal"
$NodeButtons.HorizontalAlignment = "Center"
$NodeDownloadButton = New-SplashButton "Download Node.js" 0xE896 "primary"
$NodeCheckButton = New-SplashButton "Check Again" 0xE72C "secondary"
$NodeExitButton = New-SplashButton "Exit" 0 "plain"
$NodeButtons.Children.Add($NodeDownloadButton) | Out-Null
$NodeButtons.Children.Add($NodeCheckButton) | Out-Null
$NodeButtons.Children.Add($NodeExitButton) | Out-Null
$NodePanel.Children.Add($NodeButtons) | Out-Null
$Grid.Children.Add($NodePanel) | Out-Null

function Set-WindowSize([double]$Width, [double]$Height) {
    $Window.Width = $Width
    $Window.Height = $Height
    $area = [System.Windows.SystemParameters]::WorkArea
    $Window.Left = $area.Left + [Math]::Max(0, ($area.Width - $Width) / 2)
    $Window.Top = $area.Top + [Math]::Max(0, ($area.Height - $Height) / 2)
}

$script:ShowNodePanel = {
    $script:Phase = "NodeMissing"
    $LoadingText.Visibility = "Collapsed"
    $ProgressStack.Visibility = "Collapsed"
    $VersionText.Visibility = "Collapsed"
    if ($Image) {
        if ($script:NodeLogo) { $Image.Source = $script:NodeLogo }
        $Image.Width = 230
        $Image.Height = 104
        $Image.Margin = New-Object System.Windows.Thickness(0, 0, 0, 10)
    }
    $Border.Padding = New-Object System.Windows.Thickness(34, 26, 34, 30)
    $NodePanel.Visibility = "Visible"
    Set-WindowSize 600 530
}

$script:HideNodePanel = {
    $NodePanel.Visibility = "Collapsed"
    $LoadingText.Visibility = "Visible"
    $ProgressStack.Visibility = "Visible"
    $VersionText.Visibility = "Visible"
    if ($Image) {
        if ($script:FullLogo) { $Image.Source = $script:FullLogo }
        $Image.Width = 280
        $Image.Height = 190
        $Image.Margin = New-Object System.Windows.Thickness(0)
    }
    $Border.Padding = New-Object System.Windows.Thickness(24)
    Set-WindowSize 520 350
}

$NodeDownloadButton.Add_Click({
    try { Start-Process $NodeDownloadUrl } catch { Set-NodeStatus "Open $NodeDownloadUrl in your browser." $true }
})
$NodeCheckButton.Add_Click({
    if (Test-NodeAvailable) {
        Set-NodeStatus "" $false
        & $script:HideNodePanel
        & $script:StartAppRunner
    }
    else {
        Set-NodeStatus "Node.js still not detected. Finish the installation, then try again." $true
    }
})
$NodeCopyButton.Add_Click({
    try {
        [System.Windows.Clipboard]::SetText($NodeCommand)
        Set-NodeStatus "Command copied to clipboard." $false
    }
    catch { Set-NodeStatus "Could not copy. Select the command and copy it manually." $true }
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
