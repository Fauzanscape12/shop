@echo off
REM Start Shopee Intelligence Platform Docker Services

echo ========================================
echo   Shopee Intelligence Platform
echo   Starting Docker Services...
echo ========================================
echo.

echo Starting PostgreSQL and Redis...
docker-compose up -d

echo.
echo Waiting for services to be ready...
timeout /t 5 /nobreak > nul

echo.
echo Checking service status...
docker-compose ps

echo.
echo ========================================
echo   Services Status:
echo ========================================
echo PostgreSQL: localhost:5432
echo   User: postgres
echo   Password: postgres
echo   Database: shopee_intelligence
echo.
echo Redis: localhost:6379
echo.
echo PgAdmin (if enabled): http://localhost:5050
echo   Email: admin@shopee-intelligence.com
echo   Password: admin
echo ========================================
echo.
echo To stop services:
echo   docker-compose down
echo.
echo To view logs:
echo   docker-compose logs -f
echo ========================================

pause
