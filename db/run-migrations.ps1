# =====================================================================
# EYVORA — local migration runner (ADDITIVE ONLY, never destructive)
#
# Usage (from repository root):
#   powershell -ExecutionPolicy Bypass -File db\run-migrations.ps1
#
# What it does:
#   1. Asks for the MySQL root password with masked input (never echoed/stored).
#   2. Takes a timestamped logical backup: eyvora_pre_migration_<stamp>.sql
#   3. Runs 00_preflight_checks.sql (read-only) and prints the output.
#   4. Applies V1, V2, V3, V4, V6, V8 in order.
#   5. Stops immediately on any error.
#
# V5/V7 are optional and intentionally not applied here.
# =====================================================================

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$migrations = Join-Path $repoRoot 'db\migrations\draft'

$mysqlDefault = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe'
if (Test-Path $mysqlDefault) {
    $mysql = $mysqlDefault
    $mysqldump = Join-Path (Split-Path $mysql) 'mysqldump.exe'
} else {
    $mysql = (Get-Command mysql.exe -ErrorAction Stop).Source
    $mysqldump = Join-Path (Split-Path $mysql) 'mysqldump.exe'
}

if (-not (Test-Path $mysqldump)) { throw "mysqldump.exe not found next to $mysql" }
if (-not (Test-Path $migrations)) { throw "Migrations folder not found: $migrations" }

$db = 'eyvora'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $repoRoot "eyvora_pre_migration_$stamp.sql"

Write-Host "MySQL client: $mysql"
Write-Host "Database:     $db"
Write-Host "Migrations:   $migrations"
Write-Host ''

$password = Read-Host -MaskInput 'MySQL root password'
if ([string]::IsNullOrWhiteSpace($password)) { throw 'No password entered.' }

# --- 1. Backup (result-file avoids PowerShell UTF-16 redirection) ---------
Write-Host "Taking backup -> $backup"
$env:MYSQL_PWD = $password
& $mysqldump -u root --protocol=TCP -h 127.0.0.1 -P 3306 `
    --single-transaction --routines --triggers --events `
    --default-character-set=utf8mb4 --result-file="$backup" $db
$backupExit = $LASTEXITCODE
Remove-Item Env:MYSQL_PWD
if ($backupExit -ne 0) {
    throw "Backup failed (exit $backupExit). Fix MySQL access before applying migrations."
}
Write-Host 'Backup complete.'
Write-Host ''

function Invoke-Migration([string]$file) {
    Write-Host "Applying $(Split-Path $file -Leaf) ..."
    $env:MYSQL_PWD = $password
    Get-Content -Raw $file |
        & $mysql -u root --protocol=TCP -h 127.0.0.1 -P 3306 `
            --default-character-set=utf8mb4 $db
    $exit = $LASTEXITCODE
    Remove-Item Env:MYSQL_PWD
    if ($exit -ne 0) { throw "Migration failed: $file (exit $exit)" }
    Write-Host ''
}

# --- 2. Preflight (read-only) -------------------------------------------
Invoke-Migration (Join-Path $migrations '00_preflight_checks.sql')

# --- 3. Additive migrations in order ------------------------------------
$ordered = @(
    'V1__product_specs.sql',
    'V2__product_merchandising.sql',
    'V3__payment_transactions.sql',
    'V4__orders_extensions.sql',
    'V6__categories.sql',
    'V8__product_images.sql'
)
foreach ($name in $ordered) {
    Invoke-Migration (Join-Path $migrations $name)
}

Write-Host 'All migrations applied successfully.'
Write-Host 'Optional migrations not applied: V5__addresses.sql, V7__hardening.sql'
Write-Host ''
Write-Host 'Verify counts (products must stay 100, users 0 until registration):'
Write-Host "  SELECT COUNT(*) FROM products;"
Write-Host "  SELECT COUNT(*) FROM product_specs;"
Write-Host "  SELECT COUNT(*) FROM product_images;"
Write-Host "  SELECT COUNT(*) FROM payment_transactions;"
