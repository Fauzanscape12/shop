@echo off
REM Debug Shopee DOM Structure dengan Brave

echo ====================================
echo Shopee DOM Structure Debugger
echo ====================================
echo.

echo Opening Brave with Shopee search page...
echo.

REM Buka Brave ke halaman Shopee
start "" "C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe" "https://shopee.co.id/search?keyword=kondom"

echo.
echo ====================================
echo INSTRUKSI:
echo ====================================
echo.
echo 1. Tunggu halaman Shopee termuat sepenuhnya
echo 2. Buka Developer Tools (F12)
echo 3. Pilih tab "Console"
echo 4. Copy dan paste script berikut ke console:
echo.
echo ====================================
echo fetch('file:///%~dp0debug-shopee-selectors.js')
echo   .then(r => r.text())
echo   .then(eval)
echo ====================================
echo.
echo ATAU buka file ini langsung di browser:
echo file:///%~dp0debug-shopee-selectors.html
echo.
pause
