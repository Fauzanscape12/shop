// PASTE DI CONSOLE BROWSER (F12) di halaman Shopee search/category
// Ini akan menemukan selector yang benar untuk produk Shopee

console.log("=== SHOPEE DOM STRUCTURE DEBUGGER ===")

// 1. Cari semua elemen yang mengandung "Rp" (harga)
console.log("\n1. MENCARI ELEMEN DENGAN HARGA:")
const allElements = document.querySelectorAll('*')
let productElements = []

allElements.forEach(el => {
  const text = el.textContent || ''
  // Cari elemen yang mengandung harga
  if (text.includes('Rp') && text.match(/Rp\s*[\d.]+/)) {
    // Pastikan elemen tidak terlalu besar/kecil
    if (text.length > 20 && text.length < 500) {
      const hasImg = el.querySelector('img') !== null
      const hasLink = el.querySelector('a') !== null || el.tagName === 'A'

      if (hasImg && hasLink) {
        productElements.push(el)
      }
    }
  }
})

console.log(`   Ditemukan ${productElements.length} elemen produk potensial`)

// 2. Analisa struktur 5 elemen pertama
console.log("\n2. ANALISIS 5 ELEMEN PERTAMA:")
productElements.slice(0, 5).forEach((el, i) => {
  console.log(`\n   Elemen ${i + 1}:`)
  console.log(`      Tag: ${el.tagName}`)
  console.log(`      Class: ${el.className}`)
  console.log(`      ID: ${el.id}`)

  // Cari parent dengan class spesifik
  let parent = el
  let depth = 0
  while (parent && depth < 5) {
    if (parent.className && typeof parent.className === 'string' && parent.className.length > 0) {
      const classes = parent.className.split(' ').filter(c => c.length > 3)
      if (classes.length > 0) {
        console.log(`      Parent [${depth}] class: ${classes.slice(0, 3).join(', ')}`)
      }
    }
    parent = parent.parentElement
    depth++
  }

  // Cari data-sqe attribute
  const dataSqe = el.querySelector('[data-sqe]')
  if (dataSqe) {
    console.log(`      Found data-sqe: ${dataSqe.getAttribute('data-sqe')}`)
  }

  // Sample text
  console.log(`      Text preview: ${el.textContent.substring(0, 80)}...`)
})

// 3. Cari class yang berulang
console.log("\n3. MENCARI CLASS YANG BERULANG:")
const classCounts = {}
productElements.forEach(el => {
  if (el.className && typeof el.className === 'string') {
    const classes = el.className.split(' ')
    classes.forEach(cls => {
      if (cls.length > 3) {
        classCounts[cls] = (classCounts[cls] || 0) + 1
      }
    })
  }
})

// Sort by frequency
const sortedClasses = Object.entries(classCounts)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 10)

console.log("   Class paling sering muncul:")
sortedClasses.forEach(([className, count]) => {
  console.log(`      .${className}: ${count} kali`)
})

// 4. Cari selector yang unik
console.log("\n4. SUGGESTED SELECTORS:")
if (sortedClasses.length > 0) {
  const topClass = sortedClasses[0][0]
  console.log(`   Selector: .${topClass}`)

  // Test selector
  const testElements = document.querySelectorAll(`.${topClass}`)
  const validElements = Array.from(testElements).filter(el => {
    const text = el.textContent || ''
    return text.includes('Rp') && el.querySelector('img')
  })
  console.log(`   Hasil: ${validElements.length} elemen valid`)
}

console.log("\n=== SELESAI ===")
console.log("COPY OUTPUT INI DAN KIRIM KE DEVELOPER")
