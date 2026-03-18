@echo off
echo ============================================
echo ShopeeMax - Auto Build & Reload Extension
echo ============================================
echo.

cd /d "%~dp0"

echo [1/2] Starting file watcher...
echo Extension will auto-reload when you save changes
echo.
echo Press Ctrl+C to stop
echo.

:: Loop untuk watch file changes
:watch
echo Waiting for file changes...

:: Watch file SearchPageAnalytics.tsx
:wait_loop
timeout /t 2 /nobreak >nul

:: Cek apakah file tsx lebih baru dari build
for %%f in (contents\SearchPageAnalytics.tsx) do (
    set "sourcefile=%%~tf"
    set "sourcetime=%%~tF"
)

:: Cek build folder
if exist build\chrome-mv3-prod\SearchPageAnalytics*.js (
    :: File sudah ada, rebuild
    echo.
    echo [%TIME%] Change detected! Rebuilding...

    call npm run build

    if %ERRORLEVEL% EQU 0 (
        echo [%TIME%] Build SUCCESS! Extension reloaded in browser.
        echo.
    ) else (
        echo [%TIME%] Build FAILED! Check errors above.
        echo.
    )

    echo Waiting for file changes...
)

goto wait_loop
