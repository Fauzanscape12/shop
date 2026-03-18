#!/bin/bash

# ShopeeMax Extension Test Script
# Script untuk memudahkan testing extension

echo "🚀 ShopeeMax Extension Test Script"
echo "=================================="
echo ""

# Check if backend is running
echo "📊 Checking backend..."
if curl -s http://localhost:8000/health > /dev/null; then
    echo "✅ Backend is running on http://localhost:8000"
else
    echo "❌ Backend is not running!"
    echo "   Start backend with: cd backend && source venv/Scripts/activate && python -m uvicorn src.main:app --reload --host 0.0.0.0 --port 8000"
fi

echo ""

# Check if frontend is running
echo "🖥️  Checking frontend..."
if curl -s http://localhost:3001 > /dev/null; then
    echo "✅ Frontend is running on http://localhost:3001"
else
    echo "❌ Frontend is not running!"
    echo "   Start frontend with: cd web && npm run dev"
fi

echo ""

# Check if build folder exists
echo "📦 Checking extension build..."
if [ -d "build/chrome-mv3-dev" ]; then
    echo "✅ Extension build found!"
    echo "   Path: $(pwd)/build/chrome-mv3-dev"
else
    echo "❌ Extension build not found!"
    echo "   Run: npm run dev"
fi

echo ""
echo "📋 Test URLs:"
echo "   1. Shopee Search: https://shopee.co.id/search?keyword=kondom"
echo "   2. Dashboard: http://localhost:3001"
echo "   3. Backend API: http://localhost:8000/docs"
echo ""
echo "📝 Testing Steps:"
echo "   1. Open Chrome"
echo "   2. Navigate to: chrome://extensions/"
echo "   3. Enable 'Developer mode'"
echo "   4. Click 'Load unpacked'"
echo "   5. Select folder: build/chrome-mv3-dev"
echo "   6. Open Shopee and search for products"
echo "   7. Verify widget appears after ads section"
echo ""
echo "✨ Good luck!"
