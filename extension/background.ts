import type { PlasmoBackgroundConfig } from "plasmo"

export const config: PlasmoBackgroundConfig = {
  persist: {
    schemas: [
      {
        name: "shopeemax-storage",
        version: "1.0",
        properties: {
          apiKey: {
            type: "string",
            default: ""
          },
          apiEndpoint: {
            type: "string",
            default: "http://localhost:8000"
          },
          trackedProducts: {
            type: "array",
            items: {
              type: "object"
            }
          }
        }
      }
    ]
  }
}

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "analyzeProduct") {
    analyzeProduct(request.data)
      .then(sendResponse)
      .catch(error => {
        console.error("ShopeeMax background error:", error)
        // Return fallback calculation on error
        const fallbackScore = calculateFallbackTrendScore(request.data)
        sendResponse({
          success: true,
          data: {
            trendScore: fallbackScore,
            salesVelocity: 0,
            recommendation: getRecommendation(fallbackScore)
          }
        })
      })
    return true // Keep message channel open for async response
  }

  if (request.action === "trackProduct") {
    trackProduct(request.data)
      .then(sendResponse)
      .catch(error => sendResponse({ error: error.message }))
    return true
  }
})

async function analyzeProduct(productData: any) {
  try {
    // Get API endpoint from storage
    const result = await chrome.storage.local.get(['apiEndpoint'])
    const apiEndpoint = result.apiEndpoint || "http://localhost:8000"

    // Call backend API for trend analysis
    const response = await fetch(`${apiEndpoint}/api/v1/products/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        shopee_id: productData.shopeeId,
        shop_id: productData.shopId,
        title: productData.title,
        price: productData.price,
        sales_count: productData.sales,
        rating: productData.rating,
      })
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Failed to call backend API, using fallback:", error)
    // Fallback to client-side calculation
    const fallbackScore = calculateFallbackTrendScore(productData)
    return {
      success: true,
      data: {
        trendScore: fallbackScore,
        salesVelocity: 0,
        recommendation: getRecommendation(fallbackScore)
      }
    }
  }
}

function calculateFallbackTrendScore(productData: any): number {
  // Simple client-side trend calculation based on available data
  let score = 0

  // Sales score (40% weight)
  if (productData.sales > 10000) score += 40
  else if (productData.sales > 5000) score += 30
  else if (productData.sales > 1000) score += 20
  else if (productData.sales > 100) score += 10

  // Rating score (30% weight)
  if (productData.rating >= 4.8) score += 30
  else if (productData.rating >= 4.5) score += 25
  else if (productData.rating >= 4.0) score += 15
  else if (productData.rating >= 3.5) score += 5

  // Price category score (20% weight) - mid-range products tend to perform better
  const price = productData.price
  if (price >= 50000 && price <= 300000) score += 20
  else if (price >= 20000 && price <= 500000) score += 15
  else if (price > 0) score += 5

  // Recent activity indicator (10% weight)
  // We don't have velocity data from just scraping once, so this is 0 for now
  score += 0

  return Math.min(score, 100)
}

function getRecommendation(score: number): string {
  if (score >= 70) return "buy"
  if (score >= 40) return "watch"
  return "avoid"
}

async function trackProduct(productData: any) {
  try {
    // Get API endpoint from storage
    const result = await chrome.storage.local.get(['apiEndpoint'])
    const apiEndpoint = result.apiEndpoint || "http://localhost:8000"

    // Save product to tracked list
    const storageResult = await chrome.storage.local.get(['trackedProducts'])
    const trackedProducts = storageResult.trackedProducts || []

    // Check if already tracked
    const exists = trackedProducts.some((p: any) => p.shopeeId === productData.shopeeId)

    if (!exists) {
      trackedProducts.push({
        shopeeId: productData.shopeeId,
        shopId: productData.shopId,
        title: productData.title,
        price: productData.price,
        addedAt: new Date().toISOString()
      })

      await chrome.storage.local.set({ trackedProducts })
    }

    // Also sync to backend if available
    try {
      await fetch(`${apiEndpoint}/api/v1/products/track`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          shopee_id: productData.shopeeId,
          shop_id: productData.shopId,
          title: productData.title,
        })
      })
    } catch (err) {
      console.error("Failed to sync to backend:", err)
    }

    return {
      success: true,
      tracked: !exists
    }
  } catch (error) {
    console.error("Track product error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

// Listen for installation
chrome.runtime.onInstalled.addListener(() => {
  console.log("ShopeeMax Analytics extension installed!")
})
