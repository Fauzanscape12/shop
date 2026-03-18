// Paste ini di Console browser di halaman produk Shopee
// Ini akan membantu kita menemukan selector yang benar

console.log("=== SHOPEE PRODUCT PAGE DEBUGGER ===")

// Cek URL
console.log("URL:", window.location.href)

// Cek apakah ini halaman produk
const isProductPage = window.location.href.includes('/product') ||
                     window.location.href.includes('-i.')
console.log("Is Product Page:", isProductPage)

// Cari semua elemen yang mungkin mengandung title produk
console.log("\n=== TITLE SEARCH ===")
const titleCandidates = [
  // Selector yang sudah ada
  'h1[class*="title"]',
  '[class*="product-title"]',
  '.shopee-product-detail-page__title',
  'h1',
  // Selector tambahan yang mungkin
  '[class*="item-title"]',
  '[class*="detail-title"]',
  '.qaNIZv', // Class Shopee yang sering dipakai
  '[class*="WShwZ"]', // Class lain
  '#main > div > div > div > h1',
  '.container > div:nth-child(2) > h1'
]

titleCandidates.forEach(selector => {
  try {
    const elements = document.querySelectorAll(selector)
    if (elements.length > 0) {
      console.log(`✅ ${selector}:`, elements.length, "elements")
      elements.forEach((el, i) => {
        console.log(`  [${i}]`, el.textContent?.substring(0, 50))
      })
    }
  } catch(e) {}
})

// Cari semua h1 di halaman
console.log("\n=== ALL H1 ELEMENTS ===")
document.querySelectorAll('h1').forEach((el, i) => {
  console.log(`H1[${i}]:`, el.className, "|", el.textContent?.substring(0, 50))
})

// Cari harga
console.log("\n=== PRICE SEARCH ===")
const priceCandidates = [
  '[class*="price"]',
  '.shopee-product-detail-page__price',
  '[class*="Price"]',
  'span[class*="price"]',
  'div[class*="price"]'
]

priceCandidates.forEach(selector => {
  try {
    const elements = document.querySelectorAll(selector)
    if (elements.length > 0 && elements.length < 20) { // Batasi agar tidak terlalu banyak
      console.log(`✅ ${selector}:`, elements.length, "elements")
      elements.forEach((el, i) => {
        console.log(`  [${i}]`, el.className, "|", el.textContent?.substring(0, 30))
      })
    }
  } catch(e) {}
})

// Cari sold count
console.log("\n=== SOLD COUNT SEARCH ===")
const soldCandidates = [
  '[class*="sold"]',
  '.shopee-product-detail-page__sold-count',
  '[class*="Sold"]',
  '[class*="terjual"]'
]

soldCandidates.forEach(selector => {
  try {
    const elements = document.querySelectorAll(selector)
    if (elements.length > 0 && elements.length < 20) {
      console.log(`✅ ${selector}:`, elements.length, "elements")
      elements.forEach((el, i) => {
        console.log(`  [${i}]`, el.className, "|", el.textContent?.substring(0, 30))
      })
    }
  } catch(e) {}
})

// Cari rating
console.log("\n=== RATING SEARCH ===")
const ratingCandidates = [
  '[class*="rating"]',
  '.shopee-product-detail-page__rating-average',
  '[class*="Rating"]',
  '[class*="star"]'
]

ratingCandidates.forEach(selector => {
  try {
    const elements = document.querySelectorAll(selector)
    if (elements.length > 0 && elements.length < 20) {
      console.log(`✅ ${selector}:`, elements.length, "elements")
      elements.forEach((el, i) => {
        console.log(`  [${i}]`, el.className, "|", el.textContent?.substring(0, 30))
      })
    }
  } catch(e) {}
})

// Tampilkan struktur DOM di sekitar area produk
console.log("\n=== DOM STRUCTURE ===")
const mainContainer = document.querySelector('#main') || document.querySelector('.container') || document.body
console.log("Main container found:", mainContainer.className)

// Cari elemen dengan class mengandung kata kunci Shopee
const allElements = document.querySelectorAll('*')
const shopeeClasses = new Set()

allElements.forEach(el => {
  if (el.className && typeof el.className === 'string') {
    const classes = el.className.split(' ')
    classes.forEach(cls => {
      if (cls.includes('product') || cls.includes('detail') || cls.includes('title')) {
        shopeeClasses.add(cls)
      }
    })
  }
})

console.log("Shopee classes found:", Array.from(shopeeClasses).slice(0, 20))

console.log("\n=== SELESAI ===")
console.log("Copy hasil ini dan kirim ke developer")
