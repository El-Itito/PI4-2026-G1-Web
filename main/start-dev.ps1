$ErrorActionPreference = "Stop"

$projectRoot = $PSScriptRoot
$clientRoot = Join-Path $projectRoot "client"
$python = Join-Path $projectRoot ".venv\Scripts\python.exe"
$managePy = Join-Path $projectRoot "manage.py"
$viteBin = Join-Path $clientRoot "node_modules\.bin\vite.cmd"

if (-not (Test-Path $python -PathType Leaf)) {
    throw "Project Python environment not found. Create .venv and install requirements.txt first."
}

if (-not (Test-Path $viteBin -PathType Leaf)) {
    throw "React dependencies not found. Run 'npm install' from the client directory first."
}

if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw "npm.cmd was not found. Install Node.js and ensure npm is on PATH."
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
