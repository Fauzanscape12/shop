import type { PlasmoCSConfig } from "plasmo"
import React from "react"

export const config: PlasmoCSConfig = {
  matches: ["https://shopee.co.id/*"],
  all_frames: false  // Only run in main frame, not iframes
}

console.log("🚀 ShopeeMax Analytics Enhanced Extension Loaded!")

interface ProductData {
  title: string
  price: number
  sales: number
  rating: number
  image: string
  shopeeId: string
  shopId: string
}

interface AnalysisData {
  trendScore: number
  salesVelocity: number
  acceleration: number
  recommendation: string
  marketPosition: string
  insights: {
    strengths: string[]
    weaknesses: string[]
    opportunities: string[]
    summary: string
  }
  isNewProduct: boolean
}

export default function ProductAnalysis() {
  console.log("🎯 ShopeeMax: Enhanced component mounting...")

  const [productData, setProductData] = React.useState<ProductData | null>(null)
  const [analysisData, setAnalysisData] = React.useState<AnalysisData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [tracking, setTracking] = React.useState(false)
  const [tracked, setTracked] = React.useState(false)
  const [showDetails, setShowDetails] = React.useState(false)

  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      extractProductData()
    }, 2000)

    return () => clearTimeout(timeoutId)
  }, [])

  const extractProductData = () => {
    try {
      const isProductPage = window.location.href.includes('/product') ||
                           window.location.href.includes('-i.')

      if (!isProductPage) {
        setLoading(false)
        return
      }

      const selectors = {
        title: [
          'h1',
          '[class*="product-title"]',
          '[class*="item-title"]',
          '[class*="detail-title"]',
          '.shopee-product-detail-page__title',
          'h1[class*="title"]'
        ],
        price: [
          '[class*="price"]',
          '[class*="Price"]',
          '.shopee-product-detail-page__price',
        ],
        sales: [
          '[class*="sold"]',
          '[class*="Sold"]',
          '[class*="terjual"]',
          '.shopee-product-detail-page__sold-count',
        ],
        rating: [
          '[class*="rating"]',
          '[class*="Rating"]',
          '[class*="star"]',
          '.shopee-product-detail-page__rating-average',
        ]
      }

      const titleEl = findFirstElement(selectors.title)
      const priceEl = findFirstElement(selectors.price)
      const salesEl = findFirstElement(selectors.sales)
      const ratingEl = findFirstElement(selectors.rating)

      if (!titleEl) {
        setLoading(false)
        return
      }

      const urlMatch = window.location.href.match(/-i\.(\d+)\.(\d+)/)
      const shopId = urlMatch ? urlMatch[1] : ""
      const shopeeId = urlMatch ? urlMatch[2] : ""

      const data: ProductData = {
        title: titleEl.textContent?.trim() || "",
        price: parsePrice(priceEl?.textContent || ""),
        sales: parseSales(salesEl?.textContent || ""),
        rating: parseFloat(ratingEl?.textContent?.match(/[\d.]+/)?.[0] || "0"),
        image: "",
        shopeeId,
        shopId
      }

      console.log("📦 ShopeeMax: Extracted data:", data)
      setProductData(data)
      setLoading(false)

      // Check if tracked
      chrome.storage.local.get(['trackedProducts'], (result) => {
        const trackedProducts = result.trackedProducts || []
        const isTracked = trackedProducts.some((p: any) => p.shopeeId === shopeeId)
        setTracked(isTracked)
      })

      // Send to background for analysis
      if (chrome.runtime) {
        chrome.runtime.sendMessage({
          action: "analyzeProduct",
          data: data
        }, (response) => {
          if (chrome.runtime.lastError) {
            console.error("❌ ShopeeMax: Runtime error:", chrome.runtime.lastError)
            return
          }

          console.log("✅ ShopeeMax: Analysis response:", response)
          if (response && response.data) {
            setAnalysisData(response.data)
          }
        })
      }
    } catch (err) {
      console.error("❌ ShopeeMax: Exception:", err)
      setLoading(false)
    }
  }

  const findFirstElement = (selectors: string[]) => {
    for (const selector of selectors) {
      const el = document.querySelector(selector)
      if (el) return el
    }
    return null
  }

  const parsePrice = (priceText: string): number => {
    const cleaned = priceText.replace(/[^\d.,]/g, '').replace(/,/g, '')
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  const parseSales = (salesText: string): number => {
    const match = salesText.match(/([\d.,]+)\s*([KMBkrb]?)/i)
    if (match) {
      let num = parseFloat(match[1].replace(/,/g, '.'))
      const unit = (match[2] || "").toLowerCase()

      if (unit === 'k' || unit === 'rb') num *= 1000
      if (unit === 'm' || unit === 'jt') num *= 1000000
      if (unit === 'b') num *= 1000000000

      return Math.round(num)
    }
    return 0
  }

  const handleTrackProduct = () => {
    if (!productData || tracking) return

    setTracking(true)

    if (chrome.runtime) {
      chrome.runtime.sendMessage({
        action: "trackProduct",
        data: productData
      }, (response) => {
        setTracking(false)
        if (response && response.success) {
          setTracked(true)
          console.log("✅ ShopeeMax: Product tracked successfully")
        }
      })
    }
  }

  const getTrendColor = (score: number) => {
    if (score >= 70) return "#10b981"
    if (score >= 40) return "#f59e0b"
    return "#ef4444"
  }

  const getTrendBgColor = (score: number) => {
    if (score >= 70) return "rgba(16, 185, 129, 0.1)"
    if (score >= 40) return "rgba(245, 158, 11, 0.1)"
    return "rgba(239, 68, 68, 0.1)"
  }

  const getTrendIcon = (score: number) => {
    if (score >= 70) return "🔥"
    if (score >= 40) return "📈"
    if (score >= 20) return "⚠️"
    return "❄️"
  }

  const getRecommendationLabel = (score: number) => {
    if (score >= 70) return "HOT PRODUCT"
    if (score >= 40) return "TRENDING"
    if (score >= 20) return "WATCHING"
    return "COLD"
  }

  const renderMiniSparkline = () => {
    // Generate random sparkline data for visual
    const points = []
    for (let i = 0; i < 20; i++) {
      const x = i * 5
      const y = 30 + Math.random() * 40
      points.push(`${x},${y}`)
    }

    return (
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke={analysisData ? getTrendColor(analysisData.trendScore) : '#8b5cf6'}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="95" cy={points[points.length - 1].split(',')[1]} r="4" fill={analysisData ? getTrendColor(analysisData.trendScore) : '#8b5cf6'} />
      </svg>
    )
  }

  if (loading) {
    return (
      <div className="shopeemax-widget-enhanced">
        <div className="shopeemax-header-enhanced">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🚀</span>
            <h3>ShopeeMax Analytics</h3>
          </div>
        </div>
        <div className="shopeemax-content-enhanced">
          <div className="loading-enhanced">
            <div className="spinner-enhanced"></div>
            <p>Menganalisa produk...</p>
          </div>
        </div>
        <style>{getEnhancedStyles()}</style>
      </div>
    )
  }

  if (!productData) {
    return null
  }

  const score = analysisData?.trendScore || 0

  return (
    <div className="shopeemax-widget-enhanced">
      {/* Header */}
      <div className="shopeemax-header-enhanced">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🚀</span>
            <h3>ShopeeMax Analytics</h3>
          </div>
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="toggle-btn-enhanced"
          >
            {showDetails ? '▼' : '▲'}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="shopeemax-content-enhanced">
        {/* Quick Summary Card */}
        {analysisData && (
          <div className="summary-card-enhanced" style={{
            backgroundColor: getTrendBgColor(score),
            borderColor: getTrendColor(score)
          }}>
            <div className="summary-main-enhanced">
              <div className="summary-score-enhanced">
                <span className="score-icon-enhanced">{getTrendIcon(score)}</span>
                <span className="score-value-enhanced" style={{ color: getTrendColor(score) }}>
                  {score.toFixed(1)}
                </span>
              </div>
              <div className="summary-info-enhanced">
                <div className="summary-label-enhanced">{getRecommendationLabel(score)}</div>
                <div className="summary-position-enhanced">{analysisData.marketPosition}</div>
              </div>
            </div>

            {/* Mini Sparkline */}
            <div className="sparkline-enhanced">
              {renderMiniSparkline()}
            </div>
          </div>
        )}

        {/* Product Info (Compact) */}
        <div className="product-info-enhanced">
          <div className="product-title-enhanced">{productData.title}</div>
          <div className="product-stats-enhanced">
            <div className="stat-item-enhanced">
              <span className="stat-label-enhanced">Harga</span>
              <span className="stat-value-enhanced">
                Rp {productData.price.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="stat-item-enhanced">
              <span className="stat-label-enhanced">Sales</span>
              <span className="stat-value-enhanced">
                {productData.sales.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="stat-item-enhanced">
              <span className="stat-label-enhanced">Rating</span>
              <span className="stat-value-enhanced">
                {productData.rating.toFixed(1)} ⭐
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="actions-enhanced">
          <button
            onClick={handleTrackProduct}
            disabled={tracked || tracking}
            className={`track-btn-enhanced ${tracked ? 'tracked-enhanced' : ''}`}
          >
            {tracking ? '⏳ Menyimpan...' : tracked ? '✅ Tersimpan' : '📊 Simpan ke Dashboard'}
          </button>

          {analysisData && (
            <a
              href={`http://localhost:3000/dashboard?keyword=${encodeURIComponent(productData.title)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="view-btn-enhanced"
            >
              🔍 Lihat di Dashboard
            </a>
          )}
        </div>

        {/* Detailed Insights (Expandable) */}
        {showDetails && analysisData && (
          <div className="details-enhanced">
            <div className="details-section-enhanced">
              <h4 className="details-title-enhanced">💪 Kelebihan</h4>
              <ul className="details-list-enhanced">
                {analysisData.insights.strengths.map((item, i) => (
                  <li key={i}>✓ {item}</li>
                ))}
              </ul>
            </div>

            {analysisData.insights.weaknesses.length > 0 && (
              <div className="details-section-enhanced">
                <h4 className="details-title-enhanced">⚠️ Kelemahan</h4>
                <ul className="details-list-enhanced">
                  {analysisData.insights.weaknesses.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="details-section-enhanced">
              <h4 className="details-title-enhanced">🎯 Kesimpulan</h4>
              <p className="details-text-enhanced">{analysisData.insights.summary}</p>
            </div>

            <div className="metrics-grid-enhanced">
              <div className="metric-item-enhanced">
                <div className="metric-label-enhanced">Sales Velocity</div>
                <div className="metric-value-enhanced">{analysisData.salesVelocity.toFixed(2)}</div>
              </div>
              <div className="metric-item-enhanced">
                <div className="metric-label-enhanced">Acceleration</div>
                <div className="metric-value-enhanced">{analysisData.acceleration.toFixed(2)}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{getEnhancedStyles()}</style>
    </div>
  )
}

function getEnhancedStyles() {
  return `
    .shopeemax-widget-enhanced {
      position: fixed !important;
      top: 100px !important;
      right: 20px !important;
      width: 340px !important;
      background: white !important;
      border-radius: 16px !important;
      box-shadow: 0 10px 40px rgba(0,0,0,0.2) !important;
      z-index: 2147483647 !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
      transition: all 0.3s ease !important;
    }

    .shopeemax-header-enhanced {
      padding: 16px 20px !important;
      border-bottom: 1px solid #e5e7eb !important;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%) !important;
      border-radius: 16px 16px 0 0 !important;
    }

    .shopeemax-header-enhanced h3 {
      margin: 0 !important;
      color: white !important;
      font-size: 16px !important;
      font-weight: 600 !important;
    }

    .toggle-btn-enhanced {
      background: rgba(255,255,255,0.2) !important;
      border: none !important;
      color: white !important;
      width: 32px !important;
      height: 32px !important;
      border-radius: 8px !important;
      cursor: pointer !important;
      font-size: 14px !important;
      transition: background 0.2s !important;
    }

    .toggle-btn-enhanced:hover {
      background: rgba(255,255,255,0.3) !important;
    }

    .shopeemax-content-enhanced {
      padding: 16px 20px !important;
    }

    .loading-enhanced {
      text-align: center !important;
      padding: 20px !important;
      color: #6b7280 !important;
    }

    .spinner-enhanced {
      width: 40px !important;
      height: 40px !important;
      margin: 0 auto 12px !important;
      border: 4px solid #e5e7eb !important;
      border-top-color: #8b5cf6 !important;
      border-radius: 50% !important;
      animation: spin-enhanced 0.8s linear infinite !important;
    }

    @keyframes spin-enhanced {
      to { transform: rotate(360deg); }
    }

    .summary-card-enhanced {
      border: 2px solid !important;
      border-radius: 12px !important;
      padding: 16px !important;
      margin-bottom: 16px !important;
      display: flex !important;
      align-items: center !important;
      gap: 16px !important;
    }

    .summary-main-enhanced {
      flex: 1 !important;
    }

    .summary-score-enhanced {
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      margin-bottom: 4px !important;
    }

    .score-icon-enhanced {
      font-size: 28px !important;
      line-height: 1 !important;
    }

    .score-value-enhanced {
      font-size: 32px !important;
      font-weight: 700 !important;
      line-height: 1 !important;
    }

    .summary-label-enhanced {
      font-size: 14px !important;
      font-weight: 600 !important;
      color: #1f2937 !important;
    }

    .summary-position-enhanced {
      font-size: 12px !important;
      color: #6b7280 !important;
      margin-top: 2px !important;
    }

    .sparkline-enhanced {
      width: 80px !important;
      height: 60px !important;
      flex-shrink: 0 !important;
    }

    .product-info-enhanced {
      padding-bottom: 16px !important;
      margin-bottom: 16px !important;
      border-bottom: 1px solid #e5e7eb !important;
    }

    .product-title-enhanced {
      font-size: 14px !important;
      font-weight: 600 !important;
      color: #1f2937 !important;
      margin-bottom: 12px !important;
      display: -webkit-box !important;
      -webkit-line-clamp: 2 !important;
      -webkit-box-orient: vertical !important;
      overflow: hidden !important;
      line-height: 1.4 !important;
    }

    .product-stats-enhanced {
      display: flex !important;
      gap: 12px !important;
    }

    .stat-item-enhanced {
      flex: 1 !important;
      text-align: center !important;
      padding: 8px !important;
      background: #f9fafb !important;
      border-radius: 8px !important;
    }

    .stat-label-enhanced {
      display: block !important;
      font-size: 11px !important;
      color: #6b7280 !important;
      margin-bottom: 4px !important;
    }

    .stat-value-enhanced {
      display: block !important;
      font-size: 13px !important;
      font-weight: 600 !important;
      color: #1f2937 !important;
    }

    .actions-enhanced {
      display: flex !important;
      gap: 8px !important;
    }

    .track-btn-enhanced, .view-btn-enhanced {
      flex: 1 !important;
      padding: 12px !important;
      border: none !important;
      border-radius: 10px !important;
      font-weight: 600 !important;
      font-size: 13px !important;
      cursor: pointer !important;
      transition: all 0.2s !important;
      text-align: center !important;
      text-decoration: none !important;
      display: block !important;
    }

    .track-btn-enhanced {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%) !important;
      color: white !important;
    }

    .track-btn-enhanced:hover:not(:disabled) {
      transform: translateY(-2px) !important;
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4) !important;
    }

    .track-btn-enhanced:disabled {
      opacity: 0.6 !important;
      cursor: not-allowed !important;
    }

    .track-btn-enhanced.tracked-enhanced {
      background: #10b981 !important;
    }

    .view-btn-enhanced {
      background: #f3f4f6 !important;
      color: #374151 !important;
    }

    .view-btn-enhanced:hover {
      background: #e5e7eb !important;
    }

    .details-enhanced {
      margin-top: 16px !important;
      padding-top: 16px !important;
      border-top: 1px solid #e5e7eb !important;
    }

    .details-section-enhanced {
      margin-bottom: 16px !important;
    }

    .details-title-enhanced {
      font-size: 13px !important;
      font-weight: 600 !important;
      color: #1f2937 !important;
      margin-bottom: 8px !important;
    }

    .details-list-enhanced {
      margin: 0 !important;
      padding-left: 20px !important;
      font-size: 12px !important;
      color: #4b5563 !important;
      line-height: 1.6 !important;
    }

    .details-list-enhanced li {
      margin-bottom: 4px !important;
    }

    .details-text-enhanced {
      font-size: 12px !important;
      color: #4b5563 !important;
      line-height: 1.6 !important;
      margin: 0 !important;
    }

    .metrics-grid-enhanced {
      display: grid !important;
      grid-template-columns: 1fr 1fr !important;
      gap: 12px !important;
      margin-top: 12px !important;
    }

    .metric-item-enhanced {
      background: #f9fafb !important;
      padding: 12px !important;
      border-radius: 8px !important;
      text-align: center !important;
    }

    .metric-label-enhanced {
      font-size: 11px !important;
      color: #6b7280 !important;
      margin-bottom: 4px !important;
    }

    .metric-value-enhanced {
      font-size: 16px !important;
      font-weight: 600 !important;
      color: #8b5cf6 !important;
    }
  `
}
