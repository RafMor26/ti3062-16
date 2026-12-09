@echo off
rem Arcana Manager - sube la version actual a AWS (ver actualizar-servidor.ps1)
title Arcana Manager - actualizar servidor AWS
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0actualizar-servidor.ps1"
