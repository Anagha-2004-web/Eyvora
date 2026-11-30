@echo off
REM =====================================================================
REM EYVORA - apply demo prices/stock (non-destructive)
REM Usage: db\run-demo-prices.cmd
REM Reads DB_PASSWORD from backend\.env.local, or prompts for it.
REM =====================================================================
setlocal enabledelayedexpansion
set "REPO=%~dp0.."
set "MYSQL=C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"

if not exist "%MYSQL%" (
  echo MySQL client not found at "%MYSQL%".
  exit /b 1
)

set "DB_PASSWORD="
for /f "usebackq tokens=1,* delims==" %%A in ("%REPO%\backend\.env.local") do (
  if /i "%%A"=="DB_PASSWORD" set "DB_PASSWORD=%%B"
)
if not defined DB_PASSWORD set /p "DB_PASSWORD=MySQL root password: "

set "MYSQL_PWD=!DB_PASSWORD!"
"%MYSQL%" -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key ^
  --default-character-set=utf8mb4 eyvora < "%~dp0set-demo-prices.sql"
set "EXITCODE=!ERRORLEVEL!"
if not "!EXITCODE!"=="0" (
  set "MYSQL_PWD="
  echo Demo price update failed with exit !EXITCODE!.
  exit /b !EXITCODE!
)
"%MYSQL%" -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key ^
  --default-character-set=utf8mb4 eyvora -e "SELECT category_id, COUNT(*) AS products, MIN(price) AS min_price, MAX(price) AS max_price, MIN(stock) AS min_stock, MAX(stock) AS max_stock FROM products GROUP BY category_id;"
set "EXITCODE=!ERRORLEVEL!"
set "MYSQL_PWD="
if not "!EXITCODE!"=="0" (
  echo Verification query failed with exit !EXITCODE!.
  exit /b !EXITCODE!
)
echo.
echo Demo prices applied.
