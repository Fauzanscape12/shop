@echo off
REM Setup Database - Run Migrations

echo ========================================
echo   Setting up Database...
echo ========================================
echo.

cd /d %~dp0..\backend

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo.
echo Installing psycopg2-binary for Alembic...
pip install psycopg2-binary

echo.
echo Running database migrations...
alembic upgrade head

echo.
echo ========================================
echo   Database Setup Complete!
echo ========================================
echo.
echo You can now start the backend server:
echo   python -m src.main
echo.
echo Or use uvicorn:
echo   uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
echo ========================================

pause
