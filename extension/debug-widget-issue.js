// Paste di Console browser (F12) di halaman Shopee search/category
// Ini akan membantu mendiagnosa kenapa widget tidak menemukan produk

console.log("=== SHOPEEMAX WIDGET DEBUGGER ===")

// 1. Cek apakah script extension loaded
console.log("\n1. EXTENSION STATUS:")
console.log("   - window.shopeemaxCapturedProducts:", window.shopeemaxCapturedProducts?.length || 0, "items")

// 2. Cek selector produk
console.log("\n2. PRODUCT SELECTOR TEST:")
const selectors = [
  '[data-sqe="item"]',
  '.shopee-search-item-result__item',
  '.col-xs-2-4.shopee-search-item-result__item'
]

selectors.forEach(sel => {
  const elements = document.querySelectorAll(sel)
  console.log(`   ${sel}:`, elements.length, "found")
  if (elements.length > 0) {
    console.log("      First element text:", elements[0].textContent?.substring(0, 100))
  }
})

// 3. Cek kandidat produk manual
console.log("\n3. MANUAL PRODUCT CHECK:")
const allElements = document.querySelectorAll('*')
let productCount = 0

allElements.forEach(el => {
  const text = el.textContent || ''
  if (text.length < 20 || text.length > 2000) return

  const hasPrice = /Rp\s*[\d.,]+/.test(text)
  const hasImage = el.querySelector('img') !== null
  const hasLink = el.querySelector('a') !== null

  if (hasPrice && hasImage && hasLink) {
    productCount++
    if (productCount <= 3) {
      console.log(`   Product ${productCount}:`)
      console.log("      - Price:", text.match(/Rp[\d\.]+/)?.[0])
      console.log("      - Has image:", hasImage)
      console.log("      - Has link:", hasLink)
      console.log("      - Element tag:", el.tagName)
      console.log("      - Element classes:", el.className)
    }
  }
})

console.log("\n   Total potential products:", productCount)

// 4. Cek network interception
console.log("\n4. NETWORK INTERCEPTION CHECK:")
console.log("   - Fetch is intercepted:", window.fetch.toString().includes('originalFetch'))
console.log("   - XHR is intercepted:", XMLHttpRequest.prototype.open.toString().includes('_url'))

// 5. Cek error di console
console.log("\n5. CHECK FOR ERRORS:")
console.log("   (Look for red errors in console above)")

console.log("\n=== END DEBUGGER ===")
console.log("\nSILAKAN KIRIM OUTPUT INI KE DEVELOPER:")
