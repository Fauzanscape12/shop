# ⚡ QUICK START - Shopee Intelligence Platform

## 🚀 Quick Start (3 Komponen Utama)

### Komponen Platform:
1. **Backend** - FastAPI + PostgreSQL
2. **Frontend** - Next.js Dashboard
3. **Extension** - Brave/Chrome Extension

---

## 📦 Cara 1: Start SEMUA (Docker - Recommended)

### Prerequisites:
- Docker & Docker Compose terinstall
- Windows: Double-click `docker-compose.yml`
- Terminal: `docker compose up -d`

### Jalankan:

```bash
# Start semua service (PostgreSQL, Redis, Backend, Frontend)
docker compose up -d

# Database otomatis di-setup
```

### Buka:
- **Dashboard:** http://localhost:3001
- **API Docs:** http://localhost:8000/docs

### Stop:
```bash
docker compose down
```

---

## 📦 Cara 2: Development Mode (Manual Setup)

### 1️⃣ Backend (FastAPI + PostgreSQL)

```bash
cd backend

# Setup virtual environment
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Setup environment
cp .env.example .env
# Edit .env sesuai kebutuhan

# Run migrations
alembic upgrade head

# Start server
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

Backend running di: **http://localhost:8000**

### 2️⃣ Frontend (Next.js Dashboard)

```bash
cd web

# Install dependencies
npm install

# Setup environment
cp .env.local.example .env.local

# Start dev server
npm run dev
```

Frontend running di: **http://localhost:3001**

### 3️⃣ Extension (Brave/Chrome) 🆕

```bash
cd extension

# Install dependencies
npm install

# Start dev mode (auto-rebuild)
npm run dev
```

**Load Extension di Brave:**
1. Buka `brave://extensions/`
2. Enable "Developer mode"
3. Klik "Load unpacked"
4. Pilih folder: `extension/build/chrome-mv3-dev/`

### 4️⃣ Redis (Optional - untuk Background Jobs)

```bash
# Docker
docker run -d -p 6379:6379 redis:7-alpine

# Or native
redis-server
```

---

## 🧪 Quick Test Extension

**Setelah extension di-load:**

1. Buka Shopee:
   ```
   https://shopee.co.id/search?keyword=kondom
   ```

2. Scroll ke bawah

3. **Widget ShopeeMax muncul!** dengan:
   - 📊 Metrics (Total Item, Penjualan, Pendapatan, dll)
   - 📋 Tombol "Detail Lengkap"
   - 💾 Tombol "Simpan" (ke database)
   - 📥 Tombol "Export CSV" (download file)

4. **Test Export CSV:**
   - Klik "📥 Export CSV"
   - File otomatis didownload
   - Buka di Excel

5. **Test Save ke Database:**
   - Klik "💾 Simpan"
   - Status berubah jadi "✅ Tersimpan"
   - Cek dashboard: produk muncul di localhost:3001

---

## 📊 Verifikasi Instalasi

### Backend Health Check:
```bash
curl http://localhost:8000/health
```
Should return: `{"status":"healthy"}`

### Frontend:
- Buka http://localhost:3001
- Dashboard akan muncul

### Extension:
- Buka halaman Shopee search/category
- Widget muncul otomatis

---

## 📖 Dokumentasi Lengkap

- **[README.md](README.md)** - Overview lengkap project
- **[EXTENSION_TEST_GUIDE.md](EXTENSION_TEST_GUIDE.md)** - Panduan testing extension
- **[SETUP_GUIDE.md](SETUP_GUIDE.md)** - Setup detail development environment

---

## 🛑 Stop Services

```bash
# Backend: CTRL+C di terminal

# Frontend: CTRL+C di terminal

# Docker:
docker compose down

# Redis:
docker stop <container_id>
```

---

## 🐛 Troubleshooting

### Backend tidak start?
```bash
# Cek PostgreSQL
docker ps | grep postgres

# Cek port 8000
netstat -ano | findstr :8000
```

### Extension tidak muncul?
1. Refresh halaman Shopee (F5)
2. Check extension enabled di `brave://extensions/`
3. Check console (F12) untuk error logs

### Frontend blank?
```bash
# Di folder web/
rm -rf .next
npm run dev
```

---

## 🎯 Next Steps

Setelah semua berjalan:

1. **Test API:** http://localhost:8000/docs
2. **Test Dashboard:** http://localhost:3001
3. **Test Extension:** Buka Shopee & search produk
4. **Test Export CSV:** Download dan buka di Excel
5. **Test Save Database:** Simpan dan cek dashboard

---

**Happy Hacking!** 🚀

*Last Updated: Maret 2025*
*Version: 2.0*
