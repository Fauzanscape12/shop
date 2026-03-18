@echo off
REM ShopeeMax Extension Test Script for Windows

echo ====================================
echo ShopeeMax Extension Test Script
echo ====================================
echo.

REM Check if backend is running
echo [1/3] Checking backend...
curl -s http://localhost:8000/health >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Backend is running on http://localhost:8000
) else (
    echo [FAIL] Backend is not running!
    echo        Start: cd backend ^&^& venv\Scripts\activate ^&^& python -m uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
)
echo.

REM Check if frontend is running
echo [2/3] Checking frontend...
curl -s http://localhost:3001 >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Frontend is running on http://localhost:3001
) else (
    echo [FAIL] Frontend is not running!
    echo        Start: cd web ^&^& npm run dev
)
echo.

REM Check if build folder exists
echo [3/3] Checking extension build...
if exist "build\chrome-mv3-dev" (
    echo [OK] Extension build found!
    echo      Path: %cd%\build\chrome-mv3-dev
) else (
    echo [FAIL] Extension build not found!
    echo       Run: npm run dev
)
echo.

echo ====================================
echo Test URLs:
echo   1. Shopee: https://shopee.co.id/search?keyword=kondom
echo   2. Dashboard: http://localhost:3001
echo   3. Backend: http://localhost:8000/docs
echo ====================================
echo.

echo Testing Steps:
echo   1. Open Chrome browser
echo   2. Go to: chrome://extensions/
echo   3. Enable 'Developer mode' (top right)
echo   4. Click 'Load unpacked' button
echo   5. Select folder: build\chrome-mv3-dev
echo   6. Go to Shopee and search for products
echo   7. Scroll down past ads section
echo   8. Verify ShopeeMax widget appears
echo.

echo Press any key to open Chrome extensions page...
pause >nul

start chrome chrome://extensions/

echo.
echo Chrome extensions page opened!
echo Follow the steps above to load the extension.
echo.
