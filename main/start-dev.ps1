$ErrorActionPreference = "Stop"

$projectRoot = $PSScriptRoot
$clientRoot = Join-Path $projectRoot "client"
$venvPaths = @()
if (-not [string]::IsNullOrWhiteSpace($env:VIRTUAL_ENV)) {
    $venvPaths += Join-Path $env:VIRTUAL_ENV "Scripts\python.exe"
}
$venvPaths += Join-Path $projectRoot ".venv\Scripts\python.exe"
$venvPaths += Join-Path $projectRoot "venv\Scripts\python.exe"
$python = $venvPaths | Where-Object { Test-Path $_ -PathType Leaf } | Select-Object -First 1
$managePy = Join-Path $projectRoot "manage.py"
$requirements = Join-Path $projectRoot "requirements.txt"
$viteBin = Join-Path $clientRoot "node_modules\.bin\vite.cmd"

if (-not $python) {
    $venvPath = Join-Path $projectRoot ".venv"
    $pythonLauncher = Get-Command py.exe -ErrorAction SilentlyContinue
    $pythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue

    if ($pythonLauncher) {
        Write-Host "Creating Python environment in .venv..."
        & $pythonLauncher.Source -3 -m venv $venvPath
    } elseif ($pythonCommand) {
        Write-Host "Creating Python environment in .venv..."
        & $pythonCommand.Source -m venv $venvPath
    } else {
        throw "Python was not found. Install Python and ensure 'py' or 'python' is on PATH."
    }

    if ($LASTEXITCODE -ne 0) {
        throw "Could not create the Python environment in '$venvPath'."
    }

    $python = Join-Path $venvPath "Scripts\python.exe"
    if (-not (Test-Path $python -PathType Leaf)) {
        throw "Python environment creation completed but '$python' was not found."
    }

    Write-Host "Installing Python requirements..."
    & $python -m pip install -r $requirements
    if ($LASTEXITCODE -ne 0) {
        throw "Installing Python requirements failed."
    }
}

$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npmCommand) {
    throw "npm.cmd was not found. Install Node.js and ensure npm is on PATH."
}

if (-not (Test-Path $viteBin -PathType Leaf)) {
    Write-Host "Installing React dependencies..."
    Push-Location $clientRoot
    try {
        & $npmCommand.Source install
        if ($LASTEXITCODE -ne 0) {
            throw "Installing React dependencies failed."
        }
    } finally {
        Pop-Location
    }

    if (-not (Test-Path $viteBin -PathType Leaf)) {
        throw "npm install completed but the Vite executable '$viteBin' was not found."
    }
}

Write-Host "Applying Django migrations..."
& $python $managePy migrate
if ($LASTEXITCODE -ne 0) {
    throw "Django migrations failed; servers were not started."
}

function Start-ServerWindow {
    param(
        [string]$Title,
        [string]$WorkingDirectory,
        [string]$Command
    )

    $safeTitle = $Title.Replace("'", "''")
    $safeWorkingDirectory = $WorkingDirectory.Replace("'", "''")
    $childCommand = "`$Host.UI.RawUI.WindowTitle = '$safeTitle'; Set-Location -LiteralPath '$safeWorkingDirectory'; $Command"
    $encodedCommand = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($childCommand))

    Start-Process -FilePath "powershell.exe" `
        -WorkingDirectory $WorkingDirectory `
        -ArgumentList @("-NoExit", "-EncodedCommand", $encodedCommand) | Out-Null
}

$safePython = $python.Replace("'", "''")
$safeManagePy = $managePy.Replace("'", "''")
$djangoCommand = "& '$safePython' '$safeManagePy' runserver 127.0.0.1:8000"
$reactCommand = "& 'npm.cmd' run dev -- --host localhost --strictPort"

Start-ServerWindow -Title "Django (8000)" -WorkingDirectory $projectRoot -Command $djangoCommand
Start-ServerWindow -Title "React / Vite (5173)" -WorkingDirectory $clientRoot -Command $reactCommand

Write-Host "Started Django at http://127.0.0.1:8000 and Vite at http://localhost:5173."
Write-Host "Use Ctrl+C in either server window to stop that server."
