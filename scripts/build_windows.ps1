$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$python = if ($env:LIKHIO_BUILD_PYTHON) {
    [IO.Path]::GetFullPath($env:LIKHIO_BUILD_PYTHON)
} else {
    Join-Path $repoRoot '.venv\Scripts\python.exe'
}
$model = Join-Path $repoRoot 'models\hand_landmarker.task'

if (-not (Test-Path -LiteralPath $python -PathType Leaf)) {
    throw "Build interpreter not found: $python. Set LIKHIO_BUILD_PYTHON or create .venv first."
}
if (-not (Test-Path -LiteralPath $model)) {
    throw 'Download the hand model first: powershell -ExecutionPolicy Bypass -File scripts/download_hand_model.ps1'
}

Push-Location $repoRoot
try {
    & $python -m pip install -r requirements-build.txt
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not install the pinned build requirements.'
    }
    & $python -m PyInstaller --noconfirm --clean installer\AirPenAI.spec
    if ($LASTEXITCODE -ne 0) {
        throw 'PyInstaller failed to bundle Likhio Board.'
    }
    $compiler = Get-Command iscc -ErrorAction SilentlyContinue
    $compilerPath = if ($compiler) { $compiler.Source } else {
        Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'
    }
    if (Test-Path -LiteralPath $compilerPath) {
        & $compilerPath installer\AirPenAI.iss
        if ($LASTEXITCODE -ne 0) {
            throw 'Inno Setup failed to compile the installer.'
        }
    }
    else {
        Write-Warning 'The bundled app folder was built. Install Inno Setup to compile installer\AirPenAI.iss into a Windows installer.'
    }
}
finally {
    Pop-Location
}
