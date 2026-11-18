@echo off
rem Works from cmd.exe or PowerShell. Passes -Build / -Check through.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-local.ps1" %*
