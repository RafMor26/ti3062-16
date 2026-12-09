@echo off
rem Arcana Manager - vista previa local (doble clic). Ver vista-previa.ps1
title Arcana Manager - vista previa local
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0vista-previa.ps1"
if errorlevel 1 pause
