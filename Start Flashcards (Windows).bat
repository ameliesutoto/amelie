@echo off
REM Double-click this file to run Revision Flashcards in your browser.
REM It must stay in the SAME folder as RevisionFlashcards.html
cd /d "%~dp0"

set FILE=RevisionFlashcards.html
set PORT=8000

if not exist "%FILE%" (
  echo Can't find %FILE% next to this launcher.
  echo Put this file in the same folder as %FILE%, then try again.
  pause
  exit /b 1
)

set PY=
where python >nul 2>nul && set PY=python
if not defined PY where py >nul 2>nul && set PY=py
if not defined PY (
  echo Python 3 isn't installed. Get it free from https://www.python.org/downloads/
  echo During install, tick "Add Python to PATH", then try again.
  pause
  exit /b 1
)

set URL=http://localhost:%PORT%/%FILE%
start "" "%URL%"

echo -----------------------------------------------------
echo  Revision Flashcards is running.
echo  If your browser didn't open, go to:
echo    %URL%
echo.
echo  KEEP THIS WINDOW OPEN while you use the app.
echo  Close this window (or press Ctrl+C) to stop.
echo -----------------------------------------------------

%PY% -m http.server %PORT%
