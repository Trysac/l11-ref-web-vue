@echo off
rem Fallback for PowerShell/cmd without GNU make. Usage: .\make.cmd <target>
"%ProgramFiles%\Git\bin\sh.exe" "%~dp0make" %*
