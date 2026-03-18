// Paste di Console (F12) di halaman Shopee search/category
// Ini akan menelusuri struktur DOM untuk review dan tanggal

console.log("=== SHOPEE PRODUCT DEBUGGER ===")

// 1. Cari elemen produk
const productElements = document.querySelectorAll('[data-sqe="item"]');
console.log(`\n1. Ditemukan ${productElements.length} produk`);

// 2. Analisa 3 produk pertama
for (let i = 0; i < Math.min(3, productElements.length); i++) {
  const el = productElements[i];
  const text = el.textContent || '';

  console.log(`\n=== PRODUK ${i + 1} ===`);
  console.log(`Text preview: ${text.substring(0, 200)}...`);

  // Cari review/ulasan pattern
  console.log('\n--- MENCARI REVIEW/ULASAN ---');
  const allEl = Array.from(el.querySelectorAll('*'));

  // Pattern 1: Cari elemen yang mengandung angka dalam kurung
  allEl.forEach(subEl => {
    const subText = subEl.textContent?.trim() || '';
    if (subText.match(/\(\d+\)\s*\(/) || subText.match(/\(\d+\s*rating/)) {
      console.log('Found rating pattern:', subText);
    }
    // Cari "ulasan", "review", "penilaian"
    if (subText.match(/(\d+)\s*(ulasan|review|rating|penilaian)/i)) {
      console.log('Found review text:', subText);
    }
    // Cari angka kecil (rating count)
    if (subText.length < 20 && subText.match(/^\d+$/)) {
      const parent = subEl.parentElement;
      const parentText = parent?.textContent || '';
      if (parentText.includes('bintang') || parentText.includes('star') || parentText.includes('(')) {
        console.log('Possible review count:', subText, 'in context:', parentText);
      }
    }
  });

  // Cari tanggal posting
  console.log('\n--- MENCARI TANGGAL POSTING ---');
  allEl.forEach(subEl => {
    const subText = subEl.textContent?.trim() || '';
    // Pattern tanggal Indonesia
    if (subText.match(/Ditambahkan/) || subText.match(/Added/) || subText.match(/Posted/)) {
      console.log('Found date text:', subText);
    }
    // Pattern angka bulan tahun
    if (subText.match(/\d{1,2}\s*(Januari|Februari|Mar|Apr|Mei|Jun|Jul|Ags|Sep|Okt|Nov|Des)/i)) {
      console.log('Found date pattern:', subText);
    }
    // Pattern relative time
    if (subText.match(/baru\s+saja|kemarin|\d+\s*hari\s*lalu/i)) {
      console.log('Found relative date:', subText);
    }
  });

  // Cari elemen dengan class mengandung "date", "time", "added", "post"
  console.log('\n--- MENCARI ELEMEN DATE/TIME ---');
  const dateEls = el.querySelectorAll('[class*="date"], [class*="time"], [class*="added"], [class*="post"]');
  dateEls.forEach(dateEl => {
    console.log('Date element class:', dateEl.className, 'text:', dateEl.textContent?.substring(0, 50));
  });

  // Tampilkan semua text pendek (mungkin hidden info)
  console.log('\n--- SEMUA TEXT PENDEK (< 30 char) ---');
  allEl.forEach(subEl => {
    const subText = subEl.textContent?.trim() || '';
    if (subText.length > 0 && subText.length < 30 && !subText.includes('Rp') && !subText.includes('Terjual')) {
      const className = subEl.className || '';
      console.log(`"${subText}" [class: ${className.substring(0, 30)}]`);
    }
  });
}

console.log('\n=== SELESAI ===');
console.log('Paste output ini ke developer untuk perbaikan lebih lanjut');
