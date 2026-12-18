$ErrorActionPreference = 'Stop'

$installer = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist\installer\LikhioBoard-Setup-0.2.0.exe'
if (-not (Test-Path -LiteralPath $installer -PathType Leaf)) {
    throw "Installer not found: $installer"
}

$tempBase = [IO.Path]::GetFullPath($env:TEMP).TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$testRoot = Join-Path $env:TEMP ('Likhio-M1-Install-' + [guid]::NewGuid().ToString('N'))
$proc = $null
try {
    $setupProcess = Start-Process -FilePath $installer -ArgumentList @(
        '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', "/DIR=$testRoot"
    ) -Wait -PassThru -WindowStyle Hidden
    if ($setupProcess.ExitCode -ne 0) { throw "Silent installer failed with code $($setupProcess.ExitCode)." }

    $app = Join-Path $testRoot 'LikhioBoard.exe'
    $internal = Join-Path $testRoot '_internal'
    $required = @(
        $app,
        (Join-Path $internal 'python314.dll'),
        (Join-Path $internal 'models\hand_landmarker.task'),
        (Join-Path $internal 'likhio\assets\fonts\HindSiliguri-Regular.ttf')
    )
    foreach ($file in $required) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            throw "Missing packaged file: $file"
        }
    }

    # Run Qt headlessly with isolated recovery data so smoke testing never opens
    # the camera or modifies the user's local Likhio documents.
    $env:QT_QPA_PLATFORM = 'offscreen'
    $env:LOCALAPPDATA = Join-Path $testRoot 'local-app-data'
    $proc = Start-Process -FilePath $app -WorkingDirectory $testRoot -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 4
    $proc.Refresh()
    if ($proc.HasExited) {
        throw "Installed executable exited during startup (code $($proc.ExitCode))."
    }
    $idleMiB = [math]::Round($proc.WorkingSet64 / 1MB, 1)
    $cpuBefore = $proc.TotalProcessorTime.TotalSeconds
    Start-Sleep -Seconds 2
    $proc.Refresh()
    $idleCpuPct = [math]::Round((($proc.TotalProcessorTime.TotalSeconds - $cpuBefore) / 2) * 100 / [Environment]::ProcessorCount, 2)
    Stop-Process -Id $proc.Id -Force
    $proc.WaitForExit()
    $proc = $null

    $uninstaller = Join-Path $testRoot 'unins000.exe'
    if (-not (Test-Path -LiteralPath $uninstaller -PathType Leaf)) {
        throw 'Uninstaller was not created.'
    }
    $uninstallProcess = Start-Process -FilePath $uninstaller -ArgumentList @(
        '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'
    ) -Wait -PassThru -WindowStyle Hidden
    if ($uninstallProcess.ExitCode -ne 0) { throw "Silent uninstaller failed with code $($uninstallProcess.ExitCode)." }

    $bundleBytes = (Get-ChildItem (Join-Path (Split-Path -Parent $PSScriptRoot) 'dist\LikhioBoard') -Recurse -File | Measure-Object -Property Length -Sum).Sum
    $installerMiB = [math]::Round((Get-Item -LiteralPath $installer).Length / 1MB, 1)
    $bundleMiB = [math]::Round($bundleBytes / 1MB, 1)
    Write-Output "PASS: silent install, required bundle files, offscreen app startup (alive at 4s), silent uninstall; idle_working_set=$idleMiB MiB; sampled_idle_cpu=$idleCpuPct%; installer=$installerMiB MiB; bundle=$bundleMiB MiB"
}
finally {
    if ($proc -and -not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    }
    $resolvedTestRoot = [IO.Path]::GetFullPath($testRoot)
    if (-not $resolvedTestRoot.StartsWith($tempBase, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing cleanup outside TEMP: $resolvedTestRoot"
    }
    if (Test-Path -LiteralPath $testRoot) {
        Remove-Item -LiteralPath $testRoot -Recurse -Force
    }
}
