# 🎯 Shopee Intelligence Platform

**Advanced Market Intelligence & Automation Platform for Shopee**

A powerful SaaS platform that provides deep market intelligence for Shopee sellers and affiliates. Detects trending products early, estimates revenue, analyzes competitors, and generates AI-powered marketing content.

---

## 🎉 Latest Updates (Maret 2025)

### ✨ **Browser Extension - COMPLETED!**
- ✅ **Smart Product Detection** - Auto-adapt dengan perubahan DOM Shopee
- ✅ **Accurate Price Parsing** - Format Indonesia (Rp 6.100, bukan Rp 6.1 rb)
- ✅ **Robust Rating Extraction** - >90% accuracy dengan pattern matching
- ✅ **Multi-Page Support** - Search, Category, All Categories
- ✅ **Export to CSV** - Download data untuk analisis Excel
- ✅ **Database Integration** - Save ke backend, tidak perlu scraping ulang

### 🚀 **Core Platform - LIVE**
- ✅ Product research dengan advanced filters
- ✅ Sales velocity tracking (daily growth monitoring)
- ✅ Trend detection algorithm (velocity + acceleration + rating)
- ✅ Competitor analysis
- ✅ Category intelligence
- ✅ Real-time dashboard dengan interactive charts

---

## 🛠️ Tech Stack

### Backend
- **Framework:** FastAPI (Python 3.11+)
- **Database:** PostgreSQL 15+
- **ORM:** SQLAlchemy 2.0
- **Migrations:** Alembic
- **Queue:** Redis + Celery
- **Cache:** Redis

### Frontend
- **Framework:** Next.js 14+ (App Router)
- **UI:** shadcn/ui + TailwindCSS
- **State:** Zustand
- **HTTP:** Axios
- **Charts:** Recharts

### Browser Extension
- **Framework:** Plasmo (React-based)
- **Target:** Chrome/Brave (Chromium-based)
- **Language:** TypeScript + React
- **Manifest:** V3 (MV3)

### Infrastructure
- **Containerization:** Docker
- **Orchestration:** Kubernetes (future)
- **Monitoring:** Sentry + Prometheus

---

## 📁 Project Structure

```
shopee-intelligence-platform/
├── backend/              # FastAPI backend
│   └── src/
│       ├── api/          # API routes
│       ├── models/       # SQLAlchemy models
│       ├── services/     # Business logic
│       ├── core/         # Configuration
│       ├── workers/      # Celery workers
│       └── utils/        # Utilities
├── web/                  # Next.js dashboard (renamed from frontend)
│   └── src/
│       ├── app/          # Next.js app dir
│       ├── components/   # React components
│       ├── lib/          # Utilities
│       └── styles/       # Global styles
├── extension/            # Browser extension 🆕
│   ├── contents/        # Content scripts
│   ├── background/      # Background scripts
│   ├── popup/           # Extension popup
│   └── assets/          # Icons, images
├── shared/               # Shared types & constants
├── infrastructure/       # Docker, K8s configs
└── docs/                 # Documentation
```

---

## 🚦 Quick Start

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- Redis 7+
- Brave/Chrome browser (for extension)

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Setup environment variables
cp .env.example .env
# Edit .env with your configuration

# Run migrations
alembic upgrade head

# Start backend server
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

Backend akan running di: **http://localhost:8000**

### 2. Frontend Setup

```bash
cd web

# Install dependencies
npm install

# Setup environment variables
cp .env.local.example .env.local

# Start development server
npm run dev
```

Frontend akan running di: **http://localhost:3001**

### 3. Extension Setup (Development)

```bash
cd extension

# Install dependencies
npm install

# Start development server (auto-rebuild)
npm run dev
```

Extension akan ter-rebuild otomatis saat file berubah.

**Load Extension di Brave:**
1. Buka `brave://extensions/`
2. Enable "Developer mode"
3. Klik "Load unpacked"
4. Pilih folder: `extension/build/chrome-mv3-dev/`

### 4. Start Redis

```bash
# Docker (recommended)
docker run -d -p 6379:6379 redis:7-alpine

# Or native Redis
redis-server
```

---

## 📊 API Documentation

Once the backend is running, visit:
- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

### Key Endpoints

#### Search Analytics
- `POST /api/v1/search-analytics/search` - Cari produk dengan Playwright
- `POST /api/v1/search-analytics/submit` - Submit data dari extension
- `GET /api/v1/search-analytics/` - Get semua data tersimpan
- `GET /api/v1/search-analytics/{id}` - Get detail by ID

#### Products
- `GET /api/v1/products/` - List produk dengan filters
- `GET /api/v1/products/{id}` - Detail produk
- `DELETE /api/v1/products/{id}` - Hapus produk

---

## 🧪 Testing

### Backend Tests

```bash
cd backend
pytest
```

### Frontend Tests

```bash
cd web
npm test
```

### Extension Tests

Lihat **`EXTENSION_TEST_GUIDE.md`** untuk panduan lengkap testing extension.

**Quick Test Extension:**
1. Buka `https://shopee.co.id/search?keyword=kondom`
2. Scroll ke bawah
3. Widget ShopeeMax akan muncul
4. Test tombol: Detail, Simpan, Export CSV

---

## 📈 Roadmap

### Phase 1: Core Platform (Q1 2025) ✅
- [x] Project setup
- [x] FastAPI backend
- [x] PostgreSQL integration
- [x] Playwright crawler
- [x] Sales velocity tracking
- [x] Trend detection algorithm
- [x] Product research dashboard
- [x] Real-time charts dengan Recharts

### Phase 2: Intelligence Layer (Q2 2025) 🚧
- [x] Market gap finder (completed)
- [x] Advanced competitor analysis
- [x] Category analytics
- [ ] Keyword intelligence (in progress)
- [ ] Price history tracking
- [ ] Stock alerts

### Phase 3: Browser Extension (Q3 2025) ✅ **COMPLETED**
- [x] Chrome extension (Plasmo)
- [x] Smart product detection
- [x] Real-time data collection
- [x] Backend integration
- [x] Export to CSV
- [x] Multi-page support (search/category)
- [x] Accurate price & rating parsing

### Phase 4: AI Automation (Q4 2025) 📋
- [ ] AI script generation
- [ ] Voice generation (ElevenLabs)
- [ ] Video builder
- [ ] Caption generator
- [ ] A/B testing tools

---

## 🎯 Features Overview

### 🔍 **Product Research**
- **Advanced Filters:** Category, price range, sales velocity, rating, location
- **Sort Options:** By sales, by rating, by revenue growth, by velocity
- **Bulk Analysis:** Analyze multiple keywords/products sekaligus
- **Competitor Spy:** Lihat produk kompetitor berdasarkan toko

### 📊 **Analytics Dashboard**
- **Real-time Metrics:** Total products, sales, revenue, trends
- **Interactive Charts:** Line charts, bar charts, pie charts
- **Sales Velocity:** Track kecepatan penjualan (harian/mingguan)
- **Trend Detection:** Identifikasi produk yang sedang naik daun
- **Growth Analysis:** Acceleration & velocity scoring

### 🧩 **Browser Extension**
- **One-Click Scraping:** Scraping langsung dari halaman Shopee
- **Smart Detection:** Auto-adapt dengan perubahan DOM
- **Real-time Analysis:** Widget analytics langsung di halaman
- **Export CSV:** Download data untuk analisis offline
- **Database Sync:** Simpan hasil scraping ke database

### 🤖 **AI Automation (Upcoming)**
- **Script Generation:** AI generate script video berdasarkan data produk
- **Voice Generation:** Text-to-speech untuk video ads
- **Caption Generator:** AI generate caption untuk social media
- **A/B Testing:** Test multiple variations dan pilih yang terbaik

---

## 🔧 Development

### Database Migrations

```bash
# Create new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Rollback migration
alembic downgrade -1
```

### Extension Development

```bash
cd extension

# Development mode (auto-rebuild)
npm run dev

# Production build
npm run build

# Package for distribution
npm run package
```

### Running Background Workers

```bash
cd backend

# Activate virtual environment first
source venv/bin/activate  # or venv\Scripts\activate on Windows

# Start Celery worker
celery -A src.workers.celery_app worker --loglevel=info
```

---

## 📖 Documentation

- **[EXTENSION_TEST_GUIDE.md](EXTENSION_TEST_GUIDE.md)** - Panduan lengkap testing extension
- **[SETUP_GUIDE.md](SETUP_GUIDE.md)** - Setup detail untuk development
- **[QUICKSTART.md](QUICKSTART.md)** - Quick start guide
- **[DASHBOARD_IMPLEMENTATION.md](DASHBOARD_IMPLEMENTATION.md)** - Implementasi dashboard

---

## 🤝 Contributing

This is a commercial project. For collaboration opportunities, please contact the owner.

---

## 📄 License

Proprietary - All rights reserved

---

## 🆘 Support

For issues and questions:
1. Cek dokumentasi di folder `docs/`
2. Create issue di repository
3. Contact team for commercial inquiries

---

## 🎯 Success Stories

### What Users Can Do:

1. **Product Research**
   - Cari produk trending di kategori tertentu
   - Filter berdasarkan sales velocity, rating, harga
   - Identifikasi produk dengan growth potensial

2. **Competitor Analysis**
   - Lihat produk kompetitor
   - Bandingkan metric (harga, sales, rating)
   - Temukan market gap

3. **Data Export**
   - Export data ke CSV
   - Analisis lebih lanjut di Excel
   - Simpan ke database untuk tracking

4. **Real-time Monitoring**
   - Install extension Brave/Chrome
   - Monitoring halaman search/kategori Shopee
   - Dapatkan notifikasi real-time (upcoming)

---

**Built with ❤️ for Shopee sellers and affiliates**

*Last Updated: Maret 2025*
*Version: 2.0.0*
