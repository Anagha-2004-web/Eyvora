@echo off
rem =====================================================================
rem  EYVORA - MySQL root password reset (NON-DESTRUCTIVE)
rem
rem  Changes ONLY the root password. Tables, rows, the eyvora database
rem  and the data directory are never touched.
rem
rem  HOW TO RUN:
rem    Right-click this file -> "Run as administrator"
rem    (or open an elevated cmd and run: db\reset-root-password.cmd)
rem =====================================================================
setlocal
set "MYSQLBIN=C:\Program Files\MySQL\MySQL Server 8.4\bin"
set "MYINI=C:\ProgramData\MySQL\MySQL Server 8.4\my.ini"
set "SVC=MySQL84"
set "NEWPASS=EyvoraRoot2026#Str0ng"
set "INITSQL=%TEMP%\eyvora_root_reset.sql"
set "ERRLOG=%TEMP%\eyvora_root_reset.log"
set "NOPAUSE="
if /i "%~1"=="--no-pause" set "NOPAUSE=1"

echo ============================================================
echo  EYVORA - reset MySQL root password
echo  New password will be: %NEWPASS%
echo ============================================================
echo.

net session >nul 2>&1
if errorlevel 1 (
    echo ERROR: This script must run as Administrator.
    echo Right-click the file and choose "Run as administrator".
    echo.
    call :pause_if_needed
    exit /b 1
)

if not exist "%MYSQLBIN%\mysqld.exe" (
    echo ERROR: mysqld.exe not found in "%MYSQLBIN%".
    echo Tell the assistant the correct MySQL bin folder.
    call :pause_if_needed
    exit /b 1
)
if not exist "%MYINI%" (
    echo ERROR: my.ini not found at "%MYINI%".
    call :pause_if_needed
    exit /b 1
)

rem --- build the startup SQL that changes the password -----------------
> "%INITSQL%" echo CREATE USER IF NOT EXISTS 'root'@'localhost' IDENTIFIED BY '%NEWPASS%';
>>"%INITSQL%" echo ALTER USER 'root'@'localhost' IDENTIFIED BY '%NEWPASS%';
>>"%INITSQL%" echo ALTER USER 'root'@'localhost' ACCOUNT UNLOCK;
>>"%INITSQL%" echo GRANT ALL PRIVILEGES ON *.* TO 'root'@'localhost' WITH GRANT OPTION;
>>"%INITSQL%" echo FLUSH PRIVILEGES;

rem --- 1. stop the service ---------------------------------------------
echo [1/6] Stopping the MySQL service...
net stop %SVC%
if errorlevel 1 (
    echo.
    echo WARNING: "net stop" reported a problem. If the service is already
    echo stopped this is harmless. Continuing in 5 seconds...
    ping -n 6 127.0.0.1 >nul
)
ping -n 3 127.0.0.1 >nul

rem --- 2. start mysqld once with --init-file ---------------------------
echo [2/6] Starting MySQL briefly with the reset script...
start "eyvora-reset-mysqld" /min "%MYSQLBIN%\mysqld.exe" --defaults-file="%MYINI%" --init-file="%INITSQL%" --log-error="%ERRLOG%"

rem --- 3. wait until the new password works ----------------------------
echo [3/6] Waiting for MySQL to accept the new password...
set /a tries=0
:waitloop
set /a tries+=1
set "MYSQL_PWD=%NEWPASS%"
"%MYSQLBIN%\mysql.exe" -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key -e "SELECT 1;" >nul 2>&1
set "authok=%errorlevel%"
set "MYSQL_PWD="
if "%authok%"=="0" goto ready
if %tries% GEQ 30 goto failed
ping -n 3 127.0.0.1 >nul
goto waitloop

:ready
echo       Password accepted after %tries% attempt(s).

rem --- 4. clean shutdown of the temporary instance ---------------------
echo [4/6] Shutting down the temporary instance...
set "MYSQL_PWD=%NEWPASS%"
"%MYSQLBIN%\mysqladmin.exe" -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key shutdown >nul 2>&1
set "MYSQL_PWD="
ping -n 4 127.0.0.1 >nul
taskkill /F /IM mysqld.exe >nul 2>&1
ping -n 3 127.0.0.1 >nul

rem --- 5. start the service again --------------------------------------
echo [5/6] Starting the MySQL service...
net start %SVC%
if errorlevel 1 (
    echo ERROR: Could not start the %SVC% service.
    echo Open "services.msc" and start MySQL84 manually.
    call :pause_if_needed
    exit /b 1
)
ping -n 4 127.0.0.1 >nul

rem --- 6. verify -------------------------------------------------------
echo [6/6] Verifying...
echo.
set "MYSQL_PWD=%NEWPASS%"
"%MYSQLBIN%\mysql.exe" -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key --default-character-set=utf8mb4 -e "SELECT CURRENT_USER() AS connected_as, VERSION() AS version; SELECT user, host, plugin FROM mysql.user WHERE user = 'root'; SHOW DATABASES LIKE 'eyvora';"
set "verifyexit=%errorlevel%"
set "MYSQL_PWD="

del "%INITSQL%" >nul 2>&1

if not "%verifyexit%"=="0" (
    echo.
    echo ERROR: login with the new password still failed.
    echo See the MySQL error log: %ERRLOG%
    call :pause_if_needed
    exit /b 1
)

echo.
echo ============================================================
echo  DONE. Root password is now: %NEWPASS%
echo.
echo  Next:
echo    1. Put this in backend\.env.local:
echo         DB_PASSWORD=%NEWPASS%
echo    2. Run: db\run-migrations.cmd
echo ============================================================
echo.
call :pause_if_needed
exit /b 0

:failed
echo.
echo ERROR: MySQL did not come up or did not accept the reset script.
echo Last lines of the log (%ERRLOG%):
echo ------------------------------------------------------------
if exist "%ERRLOG%" powershell -NoProfile -Command "Get-Content -Tail 25 '%ERRLOG%'"
echo ------------------------------------------------------------
echo Restoring the service...
taskkill /F /IM mysqld.exe >nul 2>&1
ping -n 3 127.0.0.1 >nul
net start %SVC%
del "%INITSQL%" >nul 2>&1
echo.
echo Service restart attempted. Send the log above to the assistant.
call :pause_if_needed
exit /b 1

:pause_if_needed
if defined NOPAUSE exit /b 0
pause
exit /b 0
