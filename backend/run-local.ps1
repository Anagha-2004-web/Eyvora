# =====================================================================
# EYVORA — local backend runner
#
# Loads backend/.env.local into the process environment (Spring Boot does
# not read .env files by itself), then starts the packaged jar.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File backend\run-local.ps1
#   powershell -ExecutionPolicy Bypass -File backend\run-local.ps1 -Build
#   powershell -ExecutionPolicy Bypass -File backend\run-local.ps1 -Check
#
#   -Build  rebuild the jar first (mvn -DskipTests package)
#   -Check  print the resolved config with secrets masked, then exit
#   -NoDbStart  do not auto-start the user-mode MySQL instance
# =====================================================================
param(
    [switch]$Build,
    [switch]$Check,
    [switch]$NoDbStart
)

$ErrorActionPreference = 'Stop'
$backend = $PSScriptRoot
$repo = Split-Path -Parent $backend
$envFile = Join-Path $backend '.env.local'
$jar = Join-Path $backend 'eyvora-app\target\eyvora-app-1.0.0.jar'

# --- Java ---------------------------------------------------------------
if (-not $env:JAVA_HOME) {
    $jdk = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot'
    if (Test-Path $jdk) { $env:JAVA_HOME = $jdk }
}
if ($env:JAVA_HOME) { $env:Path = "$env:JAVA_HOME\bin;$env:Path" }

# --- Maven (only needed for -Build or a missing jar) --------------------
$mvn = $null
$mvnCmd = Get-Command mvn.cmd -ErrorAction SilentlyContinue
if ($mvnCmd) {
    $mvn = $mvnCmd.Source
}
if (-not $mvn) {
    $localMvn = Join-Path $repo '.tools\apache-maven-3.9.16\bin\mvn.cmd'
    if (Test-Path $localMvn) { $mvn = $localMvn }
}

# --- Load .env.local ----------------------------------------------------
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        $line = $_.Trim()
        if ($line.Length -eq 0 -or $line.StartsWith('#')) { return }
        if ($line.StartsWith('export ')) { $line = $line.Substring(7).Trim() }
        $eq = $line.IndexOf('=')
        if ($eq -lt 1) { return }
        $key = $line.Substring(0, $eq).Trim()
        $value = $line.Substring($eq + 1).Trim()
        if ($value.Length -ge 2) {
            $quoted = ($value.StartsWith('"') -and $value.EndsWith('"')) -or
                      ($value.StartsWith("'") -and $value.EndsWith("'"))
            if ($quoted) { $value = $value.Substring(1, $value.Length - 2) }
        }
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
    }
    Write-Host "Loaded $envFile"
} else {
    Write-Warning 'No backend/.env.local found; using application.yml defaults (localhost MySQL, root, empty password).'
}

if ($Check) {
    $dbUrl = if ($env:DB_URL) { $env:DB_URL } else { 'jdbc:mysql://localhost:3306/eyvora?... (application.yml default)' }
    $dbUser = if ($env:DB_USERNAME) { $env:DB_USERNAME } else { 'root (application.yml default)' }
    $cors = if ($env:CORS_ALLOWED_ORIGINS) { $env:CORS_ALLOWED_ORIGINS } else { 'http://localhost:5173,http://127.0.0.1:5173 (default)' }
    $dbPass = if ([string]::IsNullOrEmpty($env:DB_PASSWORD)) { '(empty)' } else { '***' }
    $jwt = if ([string]::IsNullOrEmpty($env:JWT_SECRET)) { '(default dev secret)' } else { '*** set ***' }
    $rzp = if ([string]::IsNullOrEmpty($env:RAZORPAY_KEY_ID)) { '(disabled)' } else { $env:RAZORPAY_KEY_ID }
    $admin = if ([string]::IsNullOrEmpty($env:ADMIN_EMAIL)) { '(not set)' } else { $env:ADMIN_EMAIL }
    Write-Host ''
    Write-Host 'Resolved configuration:'
    Write-Host "  DB_URL              = $dbUrl"
    Write-Host "  DB_USERNAME         = $dbUser"
    Write-Host "  DB_PASSWORD         = $dbPass"
    Write-Host "  JWT_SECRET          = $jwt"
    Write-Host "  CORS_ALLOWED_ORIGINS= $cors"
    Write-Host "  RAZORPAY_KEY_ID     = $rzp"
    Write-Host "  ADMIN_EMAIL         = $admin"
    Write-Host "  JAR                 = $jar (exists: $(Test-Path $jar))"
    exit 0
}

# --- Database: start the user-mode MySQL when nothing listens -----------
# The MySQL84 service needs Administrator rights on this machine, so the
# project ships an equivalent per-user instance (see run-mysql-local.ps1).
if (-not $NoDbStart) {
    $dbPort = 3306
    $dbHost = 'localhost'
    if ($env:DB_URL -match '//([^:/]+)') { $dbHost = $Matches[1] }
    if ($env:DB_URL -match ':(\d+)/') { $dbPort = [int]$Matches[1] }

    if ($dbHost -in @('localhost', '127.0.0.1')) {
        $listening = $false
        $probe = New-Object System.Net.Sockets.TcpClient
        try {
            $iar = $probe.BeginConnect($dbHost, $dbPort, $null, $null)
            if ($iar.AsyncWaitHandle.WaitOne(800)) { $probe.EndConnect($iar); $listening = $true }
        } catch {
            $listening = $false
        } finally {
            $probe.Close()
        }

        if (-not $listening) {
            $helper = Join-Path $backend 'run-mysql-local.ps1'
            if (Test-Path $helper) {
                Write-Host "No MySQL listening on $dbHost`:$dbPort - starting the local instance ..."
                & powershell -ExecutionPolicy Bypass -File $helper -Port $dbPort
                if ($LASTEXITCODE -ne 0) { throw "Could not start MySQL on port $dbPort. Run backend\run-mysql-local.ps1 -Status for details." }
            }
        }
    }
}

# --- Build if needed ----------------------------------------------------
if ($Build -or -not (Test-Path $jar)) {
    if (-not $mvn) {
        throw "Maven not found. Add Maven to PATH or use the bundled .tools\apache-maven-3.9.16."
    }
    Write-Host "Building backend with $mvn ..."
    Push-Location $backend
    try {
        & $mvn -q -DskipTests package
        if ($LASTEXITCODE -ne 0) { throw "Maven build failed (exit $LASTEXITCODE)." }
    } finally {
        Pop-Location
    }
}

# --- Run ----------------------------------------------------------------
$javaExe = 'java'
if ($env:JAVA_HOME) { $javaExe = Join-Path $env:JAVA_HOME 'bin\java.exe' }

$port = if ($env:PORT) { $env:PORT } else { '8080' }
Write-Host ''
Write-Host "Starting Eyvora backend on http://localhost:$port"
Write-Host 'Health : http://localhost:8080/actuator/health'
Write-Host 'Swagger: http://localhost:8080/swagger-ui.html'
Write-Host 'Press Ctrl+C to stop.'
Write-Host ''

& $javaExe -jar $jar
