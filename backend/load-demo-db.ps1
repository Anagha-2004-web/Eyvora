# =====================================================================
# EYVORA â€” load the demo catalogue into the local MySQL instance
#
# Idempotent: it only does the work that is still missing.
#   1. imports "eyvora db.sql" when the eyvora schema is absent
#   2. applies the additive migrations V1..V20 that are not present yet
#   3. applies demo prices (only rows still at 0/0), restored image URLs
#      and the featured-frame curation
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File backend\load-demo-db.ps1
#   powershell -ExecutionPolicy Bypass -File backend\load-demo-db.ps1 -Port 3307
# =====================================================================
param(
    [int]$Port = 3306
)

$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$mysqlHome = 'C:\Program Files\MySQL\MySQL Server 8.4'
$mysql = Join-Path $mysqlHome 'bin\mysql.exe'
$envFile = Join-Path $PSScriptRoot '.env.local'
$migrations = Join-Path $repo 'db\migrations\draft'
$dump = Join-Path $repo 'eyvora db.sql'
$db = 'eyvora'

if (-not (Test-Path $mysql)) { throw "mysql.exe not found at $mysql" }
if (-not (Test-Path $dump)) { throw "Catalogue dump not found: $dump" }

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

$password = Get-EnvValue 'DB_PASSWORD'
$env:MYSQL_PWD = $password

function Invoke-Sql([string]$query, [string]$database = $db) {
    $cli = @('--no-defaults', '-u', 'root', '-h', '127.0.0.1', '-P', "$Port",
              '--default-character-set=utf8mb4', '--batch', '--skip-column-names')
    if ($database) { $cli += $database }
    $out = & $mysql @cli -e $query 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Query failed: $query`n$out" }
    return ($out | Out-String).Trim()
}

function Invoke-SqlFile([string]$file, [string]$database = $db) {
    $cli = @('--no-defaults', '-u', 'root', '-h', '127.0.0.1', '-P', "$Port",
              '--default-character-set=utf8mb4')
    if ($database) { $cli += $database }
    $out = (Get-Content -Raw -Encoding UTF8 $file) | & $mysql @cli 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Failed: $(Split-Path $file -Leaf)`n$out" }
}

function Table-Exists([string]$table) {
    return (Invoke-Sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '$db' AND table_name = '$table';" '')
}

function Column-Count([string]$table, [string[]]$columns) {
    $list = ($columns | ForEach-Object { "'$_'" }) -join ','
    return (Invoke-Sql "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = '$db' AND table_name = '$table' AND column_name IN ($list);" '')
}

try {
    # --- 1. Catalogue ---------------------------------------------------
    if ((Invoke-Sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '$db' AND table_name = 'products';" '') -eq '0') {
        Write-Host "Importing $dump ..."
        $out = & $mysql --no-defaults -u root -h 127.0.0.1 -P $Port --default-character-set=utf8mb4 -e "source $($dump -replace '\\','/')" 2>&1
        if ($LASTEXITCODE -ne 0) { throw "Catalogue import failed.`n$out" }
    } else {
        Write-Host 'Catalogue already present; skipping import.'
    }

    # --- 2. Migrations (additive, presence-checked) ---------------------
    $steps = @(
        @{ File = 'V1__product_specs.sql';          Done = { (Table-Exists 'product_specs') -eq '1' } },
        @{ File = 'V2__product_merchandising.sql';  Done = { (Column-Count 'products' @('compare_at_price','is_featured')) -eq '2' } },
        @{ File = 'V3__payment_transactions.sql';   Done = { (Table-Exists 'payment_transactions') -eq '1' } },
        @{ File = 'V4__orders_extensions.sql';      Done = { (Column-Count 'orders' @('payment_status','tracking_number','carrier','cancelled_at','cancellation_reason')) -eq '5' } },
        @{ File = 'V5__addresses.sql';              Done = { (Table-Exists 'addresses') -eq '1' } },
        @{ File = 'V6__categories.sql';             Done = { (Invoke-Sql "SELECT COUNT(*) FROM categories WHERE name IN ('Contact Lenses','Computer Glasses','Other Eyewear');") -eq '3' } },
        @{ File = 'V7__hardening.sql';              Done = { (Column-Count 'users' @('token_version')) -eq '1' } },
        @{ File = 'V8__product_images.sql';         Done = { (Table-Exists 'product_images') -eq '1' } },
        @{ File = 'V9__prescriptions.sql';          Done = { ((Table-Exists 'user_prescriptions') -eq '1') -and ((Column-Count 'orders' @('prescription_snapshot')) -eq '1') } },
        @{ File = 'V10__email_notifications.sql';   Done = { (Table-Exists 'email_notifications') -eq '1' } },
        @{ File = 'V11__frame_size_selection.sql';  Done = { ((Column-Count 'cart' @('selected_size')) -eq '1') -and ((Column-Count 'order_items' @('selected_size')) -eq '1') } },
        @{ File = 'V12__dealers_and_roles.sql';     Done = { ((Table-Exists 'dealers') -eq '1') -and ((Invoke-Sql "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = '$db' AND table_name = 'users' AND column_name = 'role' AND column_type LIKE '%super_admin%';" '') -eq '1') } },
        @{ File = 'V13__brands.sql';                Done = { ((Table-Exists 'brands') -eq '1') -and ((Invoke-Sql 'SELECT COUNT(*) FROM brands;') -ge '6') } },
        @{ File = 'V14__products_marketplace.sql';  Done = { (Column-Count 'products' @('dealer_id','brand_id','tryon_asset_url','tryon_status','row_version')) -eq '5' } },
        @{ File = 'V15__sub_orders.sql';            Done = { ((Table-Exists 'sub_orders') -eq '1') -and ((Column-Count 'orders' @('subtotal_amount','platform_fee')) -eq '2') } },
        @{ File = 'V16__order_items_sub_order.sql'; Done = { (Column-Count 'order_items' @('sub_order_id','dealer_id','brand_name','product_name_snapshot','image_url_snapshot')) -eq '5' } },
        @{ File = 'V17__shipment_events.sql';       Done = { (Table-Exists 'shipment_events') -eq '1' } },
        @{ File = 'V18__email_outbox.sql';          Done = { (Column-Count 'email_notifications' @('subject','body_html')) -eq '2' } },
        @{ File = 'V19__support_contacts.sql';      Done = { (Table-Exists 'support_contacts') -eq '1' } },
        @{ File = 'V20__leads.sql';                 Done = { (Table-Exists 'leads') -eq '1' } }
    )

    foreach ($step in $steps) {
        if (& $step.Done) {
            Write-Host "Skipping $($step.File) (already applied)."
            continue
        }
        Write-Host "Applying $($step.File) ..."
        Invoke-SqlFile (Join-Path $migrations $step.File)
    }

    # --- 3. Demo content (idempotent) -----------------------------------
    Write-Host 'Applying demo prices ...'
    Invoke-SqlFile (Join-Path $repo 'db\set-demo-prices.sql')

    Write-Host 'Restoring catalogue image URLs ...'
    Invoke-SqlFile (Join-Path $repo 'db\restore-removed-images.sql')

    Write-Host 'Curating featured frames ...'
    Invoke-SqlFile (Join-Path $repo 'db\seed-featured-demo.sql')

    # --- 4. Summary -----------------------------------------------------
    $products = Invoke-Sql 'SELECT COUNT(*) FROM products;'
    $active = Invoke-Sql 'SELECT COUNT(*) FROM products WHERE is_active = 1;'
    $priced = Invoke-Sql 'SELECT COUNT(*) FROM products WHERE price > 0;'
    $featured = Invoke-Sql 'SELECT COUNT(*) FROM products WHERE is_featured = 1;'
    Write-Host ''
    Write-Host "Products: $products (active $active, priced $priced, featured $featured)"
    Write-Host "Database '$db' is ready on 127.0.0.1:$Port."
} finally {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}

