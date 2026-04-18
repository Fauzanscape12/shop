@echo off
REM === ShopeeMax Debug Launcher ===
REM Buka Brave dengan remote debugging + auto-load extension
REM Profile persistent di brave-debug-profile/ (session & extension tetap ada)

set BRAVE="C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"
set PROFILE=%~dp0brave-debug-profile
set EXT=%~dp0extension\build\chrome-mv3-prod

echo [ShopeeMax] Starting Brave with CDP on port 9222...
echo [ShopeeMax] Profile: %PROFILE%
echo [ShopeeMax] Extension: %EXT%
echo.

start "" %BRAVE% --remote-debugging-port=9222 --user-data-dir="%PROFILE%" --load-extension="%EXT%" --no-first-run --restore-last-session https://shopee.co.id

echo [ShopeeMax] Brave started. Run dev_watcher:
echo   python dev_watcher.py
