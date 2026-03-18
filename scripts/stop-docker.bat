@echo off
REM Stop Shopee Intelligence Platform Docker Services

echo ========================================
echo   Stopping Docker Services...
echo ========================================

docker-compose down

echo.
echo Services stopped. Data is preserved in Docker volumes.
echo.
echo To completely remove everything (including data):
echo   docker-compose down -v
echo.

pause
