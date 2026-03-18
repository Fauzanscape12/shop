@echo off
REM Test Backend API

echo ========================================
echo   Testing Backend API
echo ========================================
echo.

echo Waiting for backend to start...
timeout /t 3 /nobreak > nul

echo.
echo Testing Health Check...
curl -s http://localhost:8000/health
echo.

echo.
echo ========================================
echo   Backend Test Complete!
echo ========================================
echo.
echo Open API Documentation:
echo   http://localhost:8000/docs
echo.

pause
