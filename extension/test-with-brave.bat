@echo off
REM ShopeeMax Extension Test Script for Brave Browser

echo ====================================
echo ShopeeMax Extension Test - Brave
echo ====================================
echo.

REM Path to Brave browser
set BRAVE_PATH="C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"

REM Path to extension build
set EXTENSION_PATH="%cd%\build\chrome-mv3-dev"

echo Checking Brave browser...
if exist %BRAVE_PATH% (
    echo [OK] Brave browser found!
    echo      Path: %BRAVE_PATH%
) else (
    echo [FAIL] Brave browser not found at: %BRAVE_PATH%
    echo        Please install Brave or update the path in this script.
    pause
    exit /b 1
)
echo.

echo Checking extension build...
if exist %EXTENSION_PATH% (
    echo [OK] Extension build found!
    echo      Path: %EXTENSION_PATH%
) else (
    echo [FAIL] Extension build not found!
    echo       Run: npm run dev
    pause
    exit /b 1
)
echo.

echo ====================================
echo Launching Brave with Extension...
echo ====================================
echo.

REM Launch Brave with the extension loaded
echo Opening Brave with:
echo   - Extension: %EXTENSION_PATH%
echo   - Target URL: https://shopee.co.id/search?keyword=kondom
echo.

%BRAVE_PATH% --load-extension=%EXTENSION_PATH% "https://shopee.co.id/search?keyword=kondom"

echo.
echo Brave launched with extension!
echo.
echo Testing Steps:
echo   1. Extension should be auto-loaded
echo   2. Scroll down past ads section
echo   3. Verify ShopeeMax widget appears
echo   4. Open DevTools (F12) to check console logs
echo   5. Test buttons: "Tampilkan Data Lengkap" and "Simpan ke Dashboard"
echo.
echo ====================================
echo.
