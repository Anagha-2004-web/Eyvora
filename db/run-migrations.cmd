@echo off
rem Works from cmd.exe or PowerShell. Passes all arguments through.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-migrations.ps1" %*
