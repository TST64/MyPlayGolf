@echo off
rem Startet den Platz-Editor: Doppelklick genuegt.
rem Prueft Python und die Pakete, laedt beim ersten Mal die Geodaten und bereitet sie auf,
rem startet dann den lokalen Server und oeffnet den Editor im Browser.
chcp 65001 >nul
cd /d "%~dp0"
title Schwungloch Platz-Editor

set PY=
python --version >nul 2>nul && set PY=python
if not defined PY py -3 --version >nul 2>nul && set PY=py -3
if not defined PY (
  echo Python wurde nicht gefunden.
  echo Bitte Python 3 von https://www.python.org/downloads/ installieren
  echo und dabei "Add python.exe to PATH" ankreuzen. Danach erneut starten.
  start "" https://www.python.org/downloads/
  pause
  exit /b 1
)

%PY% -c "import numpy, PIL" >nul 2>nul
if errorlevel 1 (
  echo Installiere die Python-Pakete numpy und Pillow ...
  %PY% -m pip install --user numpy pillow
  if errorlevel 1 ( echo Installation fehlgeschlagen. & pause & exit /b 1 )
)

if not exist "geodaten\bremer-schweiz\editor\meta.json" (
  echo Erster Start: lade die Geodaten der Bremer Schweiz ^(etwa 80 MB^) und bereite sie auf ...
  powershell -NoProfile -ExecutionPolicy Bypass -File tools\geodaten-bremer-schweiz.ps1
  if errorlevel 1 ( echo Download fehlgeschlagen. & pause & exit /b 1 )
  %PY% tools\platz-vorbereiten.py
  if errorlevel 1 ( echo Aufbereiten fehlgeschlagen. & pause & exit /b 1 )
)

%PY% tools\server.py 8080 --editor || pause
