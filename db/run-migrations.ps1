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
#   4. Applies V1, V2, V3, V4, V6, V8, V9 and V10 in order.
#   5. Stops immediately on any error.
#
# V5/V7 are optional and intentionally not applied here.
# =====================================================================

param(
    # Optional: pass the password to run non-interactively (local automation).
    [string]$Password
)

$ErrorActionPreference = 'Stop'
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)
# The script lives in <repo>\db, so the repo root is one level up.
$repoRoot = Split-Path -Parent $PSScriptRoot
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

if ([string]::IsNullOrWhiteSpace($Password)) {
    $securePassword = Read-Host 'MySQL root password' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
        $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    if ([string]::IsNullOrWhiteSpace($password)) {
        $answer = Read-Host 'No password entered. Is the MySQL root password actually empty? (y/N)'
        if ($answer -notmatch '^[Yy]') { throw 'Aborted. Run the script again and enter the root password.' }
    }
} else {
    $password = $Password
    Write-Host 'Using the password supplied on the command line.'
}

# --- 1. Backup (result-file avoids PowerShell UTF-16 redirection) ---------
Write-Host "Taking backup -> $backup"
$env:MYSQL_PWD = $password
try {
    & $mysqldump -u root --protocol=TCP -h 127.0.0.1 -P 3306 `
        --single-transaction --routines --triggers --events `
        --default-character-set=utf8mb4 --result-file="$backup" $db
    $backupExit = $LASTEXITCODE
} finally {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}
if ($backupExit -ne 0) {
    throw "Backup failed (exit $backupExit). Fix MySQL access before applying migrations."
}
Write-Host 'Backup complete.'
Write-Host ''

function Invoke-MysqlFile([string]$file) {
    Write-Host "Applying $(Split-Path $file -Leaf) ..."
    $env:MYSQL_PWD = $password
    try {
        Get-Content -Raw -Encoding UTF8 $file |
            & $mysql -u root --protocol=TCP -h 127.0.0.1 -P 3306 `
                --default-character-set=utf8mb4 $db
        $exit = $LASTEXITCODE
    } finally {
        Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
    }
    if ($exit -ne 0) { throw "Migration failed: $file (exit $exit)" }
    Write-Host ''
}

function Invoke-MysqlScalar([string]$query) {
    $env:MYSQL_PWD = $password
    try {
        $output = & $mysql -u root --protocol=TCP -h 127.0.0.1 -P 3306 `
            --default-character-set=utf8mb4 --batch --skip-column-names `
            -e $query $db
        $exit = $LASTEXITCODE
    } finally {
        Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
    }
    if ($exit -ne 0) { throw "Query failed (exit $exit): $query" }
    return ($output | Out-String).Trim()
}

# --- 2. Preflight (read-only) -------------------------------------------
Invoke-MysqlFile (Join-Path $migrations '00_preflight_checks.sql')

# --- 3. Additive migrations in order, skipping already-applied ones -----
$steps = @(
    @{ File = 'V1__product_specs.sql'; Expected = '1'
       Check = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'product_specs';" },
    @{ File = 'V2__product_merchandising.sql'; Expected = '2'
       Check = "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name IN ('compare_at_price','is_featured');" },
    @{ File = 'V3__payment_transactions.sql'; Expected = '1'
       Check = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'payment_transactions';" },
    @{ File = 'V4__orders_extensions.sql'; Expected = '5'
       Check = "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'orders' AND column_name IN ('payment_status','tracking_number','carrier','cancelled_at','cancellation_reason');" },
    @{ File = 'V6__categories.sql'; Expected = '3'
       Check = "SELECT COUNT(*) FROM categories WHERE name IN ('Contact Lenses','Computer Glasses','Other Eyewear');" },
    @{ File = 'V8__product_images.sql'; Expected = '1'
       Check = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'product_images';" },
    @{ File = 'V9__prescriptions.sql'; Expected = '2'
       Check = "SELECT (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user_prescriptions') + (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'orders' AND column_name = 'prescription_snapshot');" },
    @{ File = 'V10__email_notifications.sql'; Expected = '1'
       Check = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'email_notifications';" }
)

foreach ($step in $steps) {
    $applied = Invoke-MysqlScalar $step.Check
    if ($applied -eq $step.Expected) {
        Write-Host "Skipping $($step.File) (already applied)."
        continue
    }
    if ($applied -ne '0') {
        throw "$($step.File) looks partially applied ($applied of $($step.Expected) objects present). Inspect the schema before re-running; no changes were made by this step."
    }
    Invoke-MysqlFile (Join-Path $migrations $step.File)
}

Write-Host 'All required migrations are applied.'
Write-Host 'Optional migrations not applied: V5__addresses.sql, V7__hardening.sql'
Write-Host ''
Write-Host 'Verify counts (products must stay 100, users 0 until registration):'
Write-Host "  SELECT COUNT(*) FROM products;"
Write-Host "  SELECT COUNT(*) FROM product_specs;"
Write-Host "  SELECT COUNT(*) FROM product_images;"
Write-Host "  SELECT COUNT(*) FROM payment_transactions;"
