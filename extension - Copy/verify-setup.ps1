# Verification Script for ShopeeMax Extension Testing
# Run this in PowerShell to verify all services are running

Write-Host "================================" -ForegroundColor Cyan
Write-Host " ShopeeMax Extension Test Verifier" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Test 1: Backend Health
Write-Host "[1/5] Testing Backend Health..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8000/health" -UseBasicParsing -TimeoutSec 5
    $data = $response.Content | ConvertFrom-Json
    if ($data.status -eq "healthy") {
        Write-Host "  ✅ Backend is healthy!" -ForegroundColor Green
        Write-Host "     Version: $($data.version)" -ForegroundColor Gray
    } else {
        Write-Host "  ❌ Backend unhealthy" -ForegroundColor Red
    }
} catch {
    Write-Host "  ❌ Backend not running!" -ForegroundColor Red
    Write-Host "     Fix: cd backend; venv\Scripts\activate; python -m uvicorn src.main:app --reload" -ForegroundColor Gray
}
Write-Host ""

# Test 2: Frontend
Write-Host "[2/5] Testing Frontend..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3001" -UseBasicParsing -TimeoutSec 5
    if ($response.Content -match "ShopeeMax|React|Vite") {
        Write-Host "  ✅ Frontend is running!" -ForegroundColor Green
        Write-Host "     URL: http://localhost:3001" -ForegroundColor Gray
    } else {
        Write-Host "  ⚠️  Frontend running but unexpected content" -ForegroundColor Yellow
    }
} catch {
    Write-Host "  ❌ Frontend not running!" -ForegroundColor Red
    Write-Host "     Fix: cd web; npm run dev" -ForegroundColor Gray
}
Write-Host ""

# Test 3: Extension Build
Write-Host "[3/5] Checking Extension Build..." -ForegroundColor Yellow
$buildPath = "extension\build\chrome-mv3-dev"
if (Test-Path $buildPath) {
    $manifest = Join-Path $buildPath "manifest.json"
    if (Test-Path $manifest) {
        Write-Host "  ✅ Extension build found!" -ForegroundColor Green
        Write-Host "     Path: $(Resolve-Path $buildPath)" -ForegroundColor Gray

        $manifestData = Get-Content $manifest | ConvertFrom-Json
        Write-Host "     Name: $($manifestData.name)" -ForegroundColor Gray
        Write-Host "     Version: $($manifestData.version)" -ForegroundColor Gray
    } else {
        Write-Host "  ❌ manifest.json not found!" -ForegroundColor Red
    }
} else {
    Write-Host "  ❌ Extension build not found!" -ForegroundColor Red
    Write-Host "     Fix: cd extension; npm run dev" -ForegroundColor Gray
}
Write-Host ""

# Test 4: API Endpoint
Write-Host "[4/5] Testing Search Analytics API..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8000/docs" -UseBasicParsing -TimeoutSec 5
    if ($response.Content -match "search-analytics") {
        Write-Host "  ✅ Search Analytics API available!" -ForegroundColor Green
        Write-Host "     Endpoint: /api/v1/search-analytics/submit" -ForegroundColor Gray
    } else {
        Write-Host "  ⚠️  API running but endpoint not found" -ForegroundColor Yellow
    }
} catch {
    Write-Host "  ❌ API not accessible!" -ForegroundColor Red
}
Write-Host ""

# Test 5: Database
Write-Host "[5/5] Checking Database..." -ForegroundColor Yellow
$dbPath = "backend\shopee_intelligence.db"
if (Test-Path $dbPath) {
    Write-Host "  ✅ Database found!" -ForegroundColor Green
    $fileInfo = Get-Item $dbPath
    Write-Host "     Size: $([math]::Round($fileInfo.Length / 1KB, 2)) KB" -ForegroundColor Gray
    Write-Host "     Modified: $($fileInfo.LastWriteTime)" -ForegroundColor Gray
} else {
    Write-Host "  ⚠️  Database not found (will be created on first run)" -ForegroundColor Yellow
}
Write-Host ""

# Summary
Write-Host "================================" -ForegroundColor Cyan
Write-Host " TESTING INSTRUCTIONS" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Open Chrome Extensions Page:" -ForegroundColor White
Write-Host "   chrome://extensions/" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Enable Developer Mode (toggle switch)" -ForegroundColor White
Write-Host ""
Write-Host "3. Click 'Load unpacked'" -ForegroundColor White
Write-Host "   Select: extension\build\chrome-mv3-dev" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Open Shopee (already opened in browser):" -ForegroundColor White
Write-Host "   https://shopee.co.id/search?keyword=kondom" -ForegroundColor Gray
Write-Host ""
Write-Host "5. Scroll down past ads section" -ForegroundColor White
Write-Host "   Widget will appear automatically!" -ForegroundColor Gray
Write-Host ""
Write-Host "6. Click 'Tampilkan Data Lengkap' to see details" -ForegroundColor White
Write-Host ""
Write-Host "7. Click 'Simpan ke Dashboard' to save data" -ForegroundColor White
Write-Host ""
Write-Host "8. Check Dashboard (already opened):" -ForegroundColor White
Write-Host "   http://localhost:3001" -ForegroundColor Gray
Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to exit, or wait 30s for auto-close" -ForegroundColor Gray
Write-Host "================================" -ForegroundColor Cyan

# Keep window open or auto-close
Start-Sleep -Seconds 30
