@echo off
echo ============================================
echo ShopeeMax - Clean Build Script
echo ============================================
echo.

cd /d "%~dp0"

echo [1/3] Cleaning build folder...
if exist build (
    rmdir /s /q build
    echo Build folder deleted.
) else (
    echo Build folder not found. Skipping...
)
echo.

echo [2/3] Installing dependencies...
call npm install
echo.

echo [3/3] Building extension...
call npm run build
echo.

if exist build\chrome-mv3-prod\SearchPageAnalytics*.js (
    echo ============================================
    echo SUCCESS! Extension built successfully.
    echo ============================================
    echo.
    echo Next steps:
    echo 1. Open chrome://extensions/
    echo 2. Remove old extension
    echo 3. Click "Load unpacked"
    echo 4. Select: build\chrome-mv3-prod
    echo 5. Refresh Shopee page (F5)
    echo.
) else (
    echo ============================================
    echo ERROR! Build failed.
    echo ============================================
    echo.
    echo Please check the error messages above.
    echo.
)

pause
