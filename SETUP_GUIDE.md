# 🚀 SHOPEE INTELLIGENCE PLATFORM - COMPLETE SETUP GUIDE

## 📋 Prerequisites

Pastikan sudah terinstall:
- ✅ **Docker Desktop** (Download: https://www.docker.com/products/docker-desktop/)
- ✅ **Python 3.11+** (https://www.python.org/downloads/)
- ✅ **Git** (optional)

---

## 🔧 STEP 1: Start Docker Services

### Opsi A: Menggunakan Script (RECOMMENDED)
```bash
# Double-click file ini:
D:\PROject\shopee-intelligence-platform\scripts\start-docker.bat
```

### Opsi B: Manual dengan Command Prompt
```bash
# 1. Buka Command Prompt atau PowerShell
# 2. Navigate ke project folder:
cd D:\PROject\shopee-intelligence-platform

# 3. Start Docker services:
docker compose up -d

# 4. Cek status:
docker compose ps
```

**Expected Output:**
```
NAME                                    STATUS          PORTS
shopee-intelligence-postgres            running         0.0.0.0:5432->5432/tcp
shopee-intelligence-redis                running         0.0.0.0:6379->6379/tcp
```

### Troubleshooting Docker:
```bash
# Jika docker compose tidak jalan, coba:
docker-compose up -d

# Jika masih error, cek Docker Desktop:
# - Pastikan Docker Desktop sudah running
# - Buka Docker Desktop, cek di taskbar
# - Tunggu sampai "Docker Desktop is running"

# Cek logs:
docker compose logs -f postgres
docker compose logs -f redis
```

---

## 🗄️ STEP 2: Setup Database

### Opsi A: Menggunakan Script (RECOMMENDED)
```bash
# Double-click file ini:
D:\PROject\shopee-intelligence-platform\scripts\setup-db.bat
```

### Opsi B: Manual
```bash
# 1. Buka Command Prompt / PowerShell
cd D:\PROject\shopee-intelligence-platform\backend

# 2. Activate virtual environment
venv\Scripts\activate

# 3. Install psycopg2-binary (required untuk Alembic)
pip install psycopg2-binary

# 4. Run migrations
alembic upgrade head
```

**Expected Output:**
```
INFO  [alembic.runtime.migration] Running upgrade-> 20250315_XXXXX, Initial migration
```

---

## 🚀 STEP 3: Start Backend Server

### Opsi A: Menggunakan Script (RECOMMENDED)
```bash
# Double-click file ini di NEW terminal:
D:\PROject\shopee-intelligence-platform\scripts\start-backend.bat
```

### Opsi B: Manual
```bash
# 1. Open NEW terminal (Command Prompt / PowerShell)
cd D:\PROject\shopee-intelligence-platform\backend

# 2. Activate virtual environment
venv\Scripts\activate

# 3. Start server (pilih salah satu):

# Option 1: Python module
python -m src.main

# Option 2: Uvicorn (recommended for development)
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

**Expected Output:**
```
INFO:     Started server process [XXXXX]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

---

## ✅ STEP 4: Verify Backend is Running

### Check Health Endpoint
```bash
# Open browser atau curl:
curl http://localhost:8000/health
```

**Expected Response:**
```json
{
  "service": "ShopeeIntelligence",
  "status": "healthy",
  "version": "1.0.0",
  "environment": "development"
}
```

### Open API Documentation
```
http://localhost:8000/docs
```

Anda akan melihat Swagger UI dengan semua endpoints:
- Products
- Analytics
- Crawler

---

## 🧪 STEP 5: Test Scraping

### Via Swagger UI (Easiest)
1. Buka http://localhost:8000/docs
2. Cari endpoint: `POST /api/v1/crawler/scrape`
3. Klik "Try it out"
4. Masukkan parameter:
   - keyword: `sepatu`
   - limit: `10`
   - sort_by: `sales`
5. Klik "Execute"

**Expected Response:**
```json
{
  "success": true,
  "message": "Successfully scraped X products for keyword: sepatu",
  "data": {
    "job_id": "...",
    "keyword": "sepatu",
    "total_scraped": 10,
    "total_saved": 10
  }
}
```

### Via curl
```bash
curl -X POST "http://localhost:8000/api/v1/crawler/scrape?keyword=sepatu&limit=10&sort_by=sales"
```

---

## 🎯 STEP 6: Test Other Endpoints

### Get Products
```bash
# Via Swagger: GET /api/v1/products

# Via curl:
curl "http://localhost:8000/api/v1/products?page=1&page_size=10&sort_by=trend_score"
```

### Get Trending Products
```bash
# Via Swagger: GET /api/v1/products/trending

# Via curl:
curl "http://localhost:8000/api/v1/products/trending?limit=20"
```

### Get Market Snapshot
```bash
# Via Swagger: GET /api/v1/analytics/market-snapshot

# Via curl:
curl "http://localhost:8000/api/v1/analytics/market-snapshot"
```

---

## 🛑 STEP 7: Stop Services (When Done)

### Stop Backend
```bash
# Di terminal tempat backend jalan:
# Tekan CTRL+C
```

### Stop Docker Services
```bash
# Double-click:
D:\PROject\shopee-intelligence-platform\scripts\stop-docker.bat

# Atau manual:
cd D:\PROject\shopee-intelligence-platform
docker compose down
```

---

## 📊 Database GUI (Optional)

### Install PgAdmin for PostgreSQL GUI
```bash
# Start with PgAdmin:
docker compose --profile admin up -d

# Open PgAdmin:
http://localhost:5050

# Login:
Email: admin@shopee-intelligence.com
Password: admin

# Add server:
# - Host: localhost
# - Port: 5432
# - User: postgres
# - Password: postgres
# - Database: shopee_intelligence
```

---

## 🔍 Common Issues & Solutions

### Issue 1: "docker compose not found"
**Solution:**
```bash
# Use docker-compose instead (dengan dash):
docker-compose up -d

# Atau install Docker Desktop:
https://www.docker.com/products/docker-desktop/
```

### Issue 2: "Database connection refused"
**Solution:**
```bash
# Cek apakah PostgreSQL container running:
docker compose ps postgres

# Cek logs:
docker compose logs postgres

# Restart container:
docker compose restart postgres
```

### Issue 3: "Module not found error"
**Solution:**
```bash
# Reinstall dependencies:
cd D:\PROject\shopee-intelligence-platform\backend
venv\Scripts\activate
pip install -r requirements.txt
```

### Issue 4: "Alembic migration failed"
**Solution:**
```bash
# Drop dan recreate database:
docker compose down -v  # ⚠️ WARNING: Deletes all data
docker compose up -d
alembic upgrade head
```

### Issue 5: Playwright not installed
**Solution:**
```bash
cd D:\PROject\shopee-intelligence-platform\backend
venv\Scripts\activate
playwright install chromium
```

---

## 📁 Project Structure After Setup

```
D:\PROject\shopee-intelligence-platform\
├── backend/
│   ├── src/
│   │   ├── api/            # API routes ✅
│   │   ├── models/         # Database models ✅
│   │   ├── services/       # Business logic ✅
│   │   ├── core/           # Configuration ✅
│   │   └── main.py         # Application entry ✅
│   ├── alembic/            # Migrations ✅
│   ├── alembic.ini         # Alembic config ✅
│   ├── venv/               # Virtual env ✅
│   ├── requirements.txt    # Dependencies ✅
│   └── .env                # Environment vars ✅
├── scripts/                # Setup scripts ✅
│   ├── start-docker.bat    # Start Docker ✅
│   ├── stop-docker.bat     # Stop Docker ✅
│   ├── setup-db.bat        # Run migrations ✅
│   ├── start-backend.bat   # Start backend ✅
│   └── test-backend.bat    # Test API ✅
├── docker-compose.yml      # Docker config ✅
├── SETUP_GUIDE.md          # This file ✅
└── PHASE1_PROGRESS.md      # Progress report ✅
```

---

## 🎓 Next Steps After Setup

### 1. Explore API Documentation
```
http://localhost:8000/docs
```

### 2. Test Scraping
- Try different keywords
- Check data di database via PgAdmin
- Monitor trend scores

### 3. Build Frontend (Phase 1b)
- Setup Next.js project
- Create product research page
- Implement filters & sorting

### 4. Advanced Features
- Scheduled scraping (Celery)
- Browser extension
- AI video generation

---

## 📞 Quick Commands Reference

```bash
# Start everything (from project root):
docker compose up -d                    # Start Docker
cd backend\venv\Scripts\activate       # Activate venv
alembic upgrade head                    # Run migrations
python -m src.main                      # Start backend

# Check status:
docker compose ps                       # Docker services
curl http://localhost:8000/health       # Backend health

# View logs:
docker compose logs -f postgres         # PostgreSQL logs
docker compose logs -f redis            # Redis logs
tail -f backend/logs/app.log           # Backend logs

# Stop everything:
docker compose down                     # Stop Docker
# Press CTRL+C in backend terminal     # Stop backend
```

---

**Last Updated:** 2026-03-15
**Status:** Ready for Setup!

**Good luck! 🚀**

---

## 🆘 Need Help?

Jika ada masalah:
1. Cek **Common Issues & Solutions** di atas
2. Cek log files:
   - Docker: `docker compose logs`
   - Backend: `backend/logs/app.log`
3. Buka **PHASE1_PROGRESS.md** untuk detail teknis
4. Pastikan Docker Desktop sudah running
