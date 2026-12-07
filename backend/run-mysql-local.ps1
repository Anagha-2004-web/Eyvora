# =====================================================================
# EYVORA — user-mode MySQL runner (no Administrator rights needed)
#
# The MySQL84 Windows service needs elevation to start on this machine
# (its data directory ACL is owned by NetworkService). This script runs a
# second, self-contained MySQL instance from the same binaries using a
# data directory under %LOCALAPPDATA% that the current user owns.
#
# It listens on the same host/port/credentials as backend/.env.local, so
# the backend and db\run-migrations.ps1 work unchanged.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File backend\run-mysql-local.ps1
#   powershell -ExecutionPolicy Bypass -File backend\run-mysql-local.ps1 -Init
#   powershell -ExecutionPolicy Bypass -File backend\run-mysql-local.ps1 -Stop
#   powershell -ExecutionPolicy Bypass -File backend\run-mysql-local.ps1 -Status
#
#   -Init          create the data directory and set the root password
#                  (reads DB_PASSWORD from backend\.env.local, or -RootPassword)
#   -Port 3306     port to listen on
#
# After -Init the database is EMPTY (no `eyvora` schema). Load the demo
# catalogue once with:
#   mysql -u root -p --default-character-set=utf8mb4 -e "source C:/.../eyvora db.sql"
#   powershell -File db\run-migrations.ps1
# =====================================================================
param(
    [switch]$Init,
    [switch]$Stop,
    [switch]$Status,
    [int]$Port = 3306,
    [string]$RootPassword
)

$ErrorActionPreference = 'Stop'

$mysqlHome = 'C:\Program Files\MySQL\MySQL Server 8.4'
$mysqld = Join-Path $mysqlHome 'bin\mysqld.exe'
$mysql = Join-Path $mysqlHome 'bin\mysql.exe'
$mysqladmin = Join-Path $mysqlHome 'bin\mysqladmin.exe'
$instanceRoot = Join-Path $env:LOCALAPPDATA 'Eyvora\mysql-local'
$dataDir = Join-Path $instanceRoot 'data'
$logFile = Join-Path $instanceRoot 'mysqld.log'
$pidFile = Join-Path $instanceRoot 'mysqld.pid'
$envFile = Join-Path $PSScriptRoot '.env.local'

if (-not (Test-Path $mysqld)) { throw "mysqld.exe not found at $mysqld" }
if (-not (Test-Path $instanceRoot)) { New-Item -ItemType Directory -Force -Path $instanceRoot | Out-Null }

function Get-EnvValue([string]$key) {
    if (-not (Test-Path $envFile)) { return $null }
    foreach ($line in Get-Content $envFile) {
        $t = $line.Trim()
        if (-not $t -or $t.StartsWith('#') -or -not $t.Contains('=')) { continue }
        $k = $t.Substring(0, $t.IndexOf('=')).Trim()
        if ($k -ne $key) { continue }
        $v = $t.Substring($t.IndexOf('=') + 1).Trim()
        if ($v.Length -ge 2 -and (($v.StartsWith('"') -and $v.EndsWith('"')) -or ($v.StartsWith("'") -and $v.EndsWith("'")))) {
            $v = $v.Substring(1, $v.Length - 2)
        }
        return $v
    }
    return $null
}

function Test-Port([int]$p) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect('127.0.0.1', $p, $null, $null)
        if (-not $iar.AsyncWaitHandle.WaitOne(700)) { return $false }
        $client.EndConnect($iar)
        return $true
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Wait-Ready([int]$p, [int]$seconds = 60) {
    for ($i = 0; $i -lt $seconds; $i++) {
        if (Test-Port $p) {
            # The port can open briefly before a fatal startup error aborts
            # the server; mysqladmin ping reports whether the server really
            # is accepting connections (exit 0 even when auth is denied).
            $prev = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            $null = & $mysqladmin --no-defaults -u root -h 127.0.0.1 -P $p ping 2>&1
            $code = $LASTEXITCODE
            $ErrorActionPreference = $prev
            if ($code -eq 0) { return $true }
        }
        Start-Sleep -Seconds 1
    }
    return $false
}

$rootPassword = if ($RootPassword) { $RootPassword } else { Get-EnvValue 'DB_PASSWORD' }

# Start-Process joins an array with spaces, so paths containing spaces must
# carry their own quotes.
$serverArgs = @(
    '--no-defaults',
    "--basedir=`"$mysqlHome`"",
    "--datadir=`"$dataDir`"",
    "--port=$Port",
    '--bind-address=127.0.0.1',
    '--mysqlx=0',
    "--log-error=`"$logFile`"",
    "--pid-file=`"$pidFile`""
)

if ($Status) {
    $tcp = Test-Port $Port
    Write-Host "Instance root : $instanceRoot"
    Write-Host "Data dir      : $dataDir (exists: $(Test-Path $dataDir))"
    Write-Host "Port $Port    : $(if ($tcp) { 'listening' } else { 'closed' })"
    if ($tcp -and (Test-Path $mysqladmin)) {
        $env:MYSQL_PWD = $rootPassword
        try { & $mysqladmin --no-defaults -u root -h 127.0.0.1 -P $Port ping 2>&1 | Write-Host } finally { Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue }
    }
    exit 0
}

if ($Stop) {
    if (-not (Test-Port $Port)) { Write-Host "Nothing listening on port $Port."; exit 0 }
    $env:MYSQL_PWD = $rootPassword
    try {
        & $mysqladmin --no-defaults -u root -h 127.0.0.1 -P $Port shutdown 2>&1 | Write-Host
    } finally {
        Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
    }
    for ($i = 0; $i -lt 15 -and (Test-Port $Port); $i++) { Start-Sleep -Seconds 1 }
    if (Test-Port $Port) { throw "MySQL is still listening on port $Port. Stop it manually." }
    Write-Host 'MySQL stopped.'
    exit 0
}

# --- Initialise a fresh data directory ---------------------------------
if ($Init) {
    if (Test-Path $dataDir) { throw "Data directory already exists: $dataDir`nDelete it only if you intend to rebuild the database." }
    if ([string]::IsNullOrWhiteSpace($rootPassword)) { throw 'No root password available. Pass -RootPassword or set DB_PASSWORD in backend\.env.local.' }
    if (Test-Port $Port) { throw "Port $Port is already in use. Stop the other MySQL instance first." }

    New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
    Write-Host "Initialising MySQL data directory: $dataDir"
    & $mysqld --no-defaults --initialize-insecure --basedir="$mysqlHome" --datadir="$dataDir" --log-error="$logFile"
    if ($LASTEXITCODE -ne 0) { throw "mysqld --initialize-insecure failed (exit $LASTEXITCODE). See $logFile" }

    Start-Process -FilePath $mysqld -WindowStyle Hidden -ArgumentList $serverArgs | Out-Null

    if (-not (Wait-Ready $Port)) { throw "MySQL did not start. See $logFile" }

    $sql = "ALTER USER 'root'@'localhost' IDENTIFIED BY '$rootPassword'; " +
           "CREATE USER IF NOT EXISTS 'root'@'127.0.0.1' IDENTIFIED BY '$rootPassword'; " +
           "GRANT ALL PRIVILEGES ON *.* TO 'root'@'127.0.0.1' WITH GRANT OPTION; FLUSH PRIVILEGES;"
    & $mysql --no-defaults -u root -h 127.0.0.1 -P $Port -e $sql
    if ($LASTEXITCODE -ne 0) { throw "Could not set the root password (exit $LASTEXITCODE)." }

    Write-Host ''
    Write-Host "MySQL is ready on 127.0.0.1:$Port (user: root, password from backend\.env.local)."
    Write-Host 'The eyvora schema is empty. Load the demo catalogue with:'
    Write-Host '  powershell -ExecutionPolicy Bypass -File backend\load-demo-db.ps1'
    exit 0
}

# --- Start (idempotent) -------------------------------------------------
if (Test-Port $Port) {
    Write-Host "MySQL already listening on 127.0.0.1:$Port."
    exit 0
}
if (-not (Test-Path $dataDir)) {
    throw "No data directory at $dataDir. Run this script once with -Init, then load the demo catalogue."
}

Start-Process -FilePath $mysqld -WindowStyle Hidden -ArgumentList $serverArgs | Out-Null

if (-not (Wait-Ready $Port)) {
    Write-Warning "MySQL did not become ready. Last log lines:"
    if (Test-Path $logFile) { Get-Content $logFile -Tail 20 }
    exit 1
}
Write-Host "MySQL is ready on 127.0.0.1:$Port."
