@echo off
REM Start Backend Server

echo ========================================
echo   Starting Shopee Intelligence Backend
echo ========================================
echo.

cd /d %~dp0..\backend

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo.
echo Starting FastAPI server...
echo.
echo Backend will be available at:
echo   - API: http://localhost:8000
echo   - Docs (Swagger): http://localhost:8000/docs
echo   - Redoc: http://localhost:8000/redoc
echo   - Health Check: http://localhost:8000/health
echo.

python -m src.main

pause
