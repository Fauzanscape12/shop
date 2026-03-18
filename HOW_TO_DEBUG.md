# 🔧 Cara Debug Shop Name & Rating Detection

## Langkah 1: Jalankan Shopee DOM Inspector

### 1. Buka Shopee
```
https://shopee.co.id/search?keyword=kondom
```

### 2. Buka Console (F12)

### 3. Copy & Paste script berikut ke console:

```javascript
(function(){console.log('🔍 Shopee DOM Inspector Started...');console.log('========================================\n');const productContainers=['.shopee-search-item-result__item','[data-sqe="item"]','.col-xs-2-4.shopee-search-item-result__item','.shopee-search-item-result__item .col-xs-2-4','[class*="search-item"]','[class*="product-item"]','[class*="item-card"]'];let foundContainer=null;let containerSelector='';for(const selector of productContainers){const elements=document.querySelectorAll(selector);if(elements.length>0){foundContainer=elements;containerSelector=selector;console.log(`✅ Found: ${selector} (${elements.length} items)`);break;}}if(!foundContainer){console.error('❌ Container tidak ditemukan!');const allElements=document.querySelectorAll('*');const candidates=[];allElements.forEach(el=>{const text=el.textContent?.trim()||'';const hasPrice=/Rp\s*[\d.,]+/.test(text);const hasLink=el.querySelector('a');const hasImage=el.querySelector('img');if(hasPrice&&hasLink&&hasImage){const rect=el.getBoundingClientRect();if(rect.width>100&&rect.height>100){candidates.push(el);}}});if(candidates.length>0){console.log(`✅ Found ${candidates.length} candidates via heuristics`);foundContainer=candidates.slice(0,10);containerSelector='HEURISTIC';}}if(!foundContainer||foundContainer.length===0){console.error('❌ Gagal total! Tidak ada produk yang ditemukan.');return;}console.log('\n📋 STEP 2: Menganalisa struktur produk pertama...\n');const firstProduct=foundContainer[0];const productHTML=firstProduct.outerHTML;console.log('Container HTML (first 800 chars):');console.log(productHTML.substring(0,800));console.log('...\n');console.log('📝 STEP 3: Mencari JUDUL produk...\n');const titleCandidates=[firstProduct.querySelector('a[href*="/product-"]'),firstProduct.querySelector('a'),firstProduct.querySelector('h1'),firstProduct.querySelector('h2'),firstProduct.querySelector('h3'),firstProduct.querySelector('[class*="title"]'),firstProduct.querySelector('[class*="name"]'),...Array.from(firstProduct.querySelectorAll('a'))];console.log('Title candidates:');titleCandidates.forEach((el,index)=>{if(el){const text=el.textContent?.trim()||el.getAttribute('title')||'';const className=el.className||'';const tag=el.tagName;if(text.length>10&&text.length<300){console.log(`${index+1}. [${tag}] ${className}`);console.log(`   Text: ${text.substring(0,80)}`);}}});console.log('\n💰 STEP 4: Mencari HARGA produk...\n');const priceElements=firstProduct.querySelectorAll('*');let foundPrices=[];priceElements.forEach((el)=>{const text=el.textContent?.trim()||'';const priceMatch=text.match(/(?:Rp\s*)?(\d{1,3}(?:\.\d{3})+)/);if(priceMatch){const price=parseInt(priceMatch[1].replace(/\./g,''));if(price>=1000&&price<=100000000){const className=el.className||'';const tag=el.tagName;if(!foundPrices.find(p=>p.price===price)){foundPrices.push({price,className,tag,text:text.substring(0,40)});}}}});foundPrices.forEach((item,index)=>{console.log(`${index+1}. [${item.tag}] ${item.className}`);console.log(`   Price: ${item.price}`);console.log(`   Text: ${item.text}`);});console.log('\n🏪 STEP 5: Mencari NAMA TOKO...\n');const shopCandidates=[firstProduct.querySelector('[class*="shop"]'),firstProduct.querySelector('[class*="store"]'),firstProduct.querySelector('[class*="seller"]'),firstProduct.querySelector('[class*="merchant"]')];console.log('Shop candidates:');shopCandidates.forEach((el,index)=>{if(el){const text=el.textContent?.trim()||'';const className=el.className||'';const tag=el.tagName;if(text.length>2&&text.length<100){console.log(`${index+1}. [${tag}] ${className}`);console.log(`   Text: ${text}`);}}});console.log('\nAll text elements (possible shop names):');const allTextElements=firstProduct.querySelectorAll('*');let possibleShops=[];allTextElements.forEach((el)=>{const text=el.textContent?.trim()||'';const className=el.className||'';if(text.length>2&&text.length<100&&!text.includes('Rp')&&!text.includes('Terjual')&&!/\d/.test(text)&&!text.includes('star')&&el.children.length===0){possibleShops.push({text,className});}});possibleShops=possibleShops.filter((item,index,self)=>index===self.findIndex((t)=>t.text===item.text));possibleShops.slice(0,15).forEach((item,index)=>{console.log(`${index+1}. ${item.text}`);console.log(`   Class: ${item.className}`);});console.log('\n⭐ STEP 6: Mencari RATING produk...\n');const ratingCandidates=[firstProduct.querySelector('[class*="rating"]'),firstProduct.querySelector('[class*="star"]'),firstProduct.querySelector('[class*="score"]')];console.log('Rating candidates:');ratingCandidates.forEach((el,index)=>{if(el){const text=el.textContent?.trim()||'';const className=el.className||'';const tag=el.tagName;console.log(`${index+1}. [${tag}] ${className}`);console.log(`   Text: ${text}`);const ratingMatch=text.match(/(\d\.\d)/);if(ratingMatch){console.log(`   ⭐ RATING FOUND: ${ratingMatch[1]}`);}}});console.log('\nSearching for rating patterns in all text...');allTextElements.forEach((el)=>{const text=el.textContent?.trim()||'';const ratingMatch=text.match(/(\d\.\d{1,2})/);if(ratingMatch){const rating=parseFloat(ratingMatch[1]);if(rating>=1.0&&rating<=5.0){const className=el.className||';console.log(`Found: ${rating} in [${className}]`);console.log(`  Text: ${text.substring(0,60)}`);}}});console.log('\n🛒 STEP 7: Mencari TERJUAL...\n');const soldPatterns=[/(\d+)\s*Terjual/,/Terjual\s*(\d+)/,/(\d+)\s*RB/,/(\d+)\s*ribu/,/(\d+)\+/];console.log('Searching for sold patterns...');allTextElements.forEach((el)=>{const text=el.textContent?.trim()||'';soldPatterns.forEach((pattern)=>{const match=text.match(pattern);if(match){const className=el.className||';console.log(`Found: ${match[0]} in [${className}]`);console.log(`  Full text: ${text.substring(0,60)}`);}})});console.log('\n📋 STEP 8: SUMMARY\n');console.log('========================================');console.log('🎯 PRODUCT CONTAINER:');console.log(`   Selector: ${containerSelector}`);console.log(`   Count: ${foundContainer.length}\n');console.log('\n✅ Inspection selesai!');console.log('📸 Silakan screenshot console ini dan kirim ke developer.');return{containerSelector,containerCount:foundContainer.length,firstProductHTML:productHTML.substring(0,1000)};})();
```

### 4. Tekan Enter

### 5. Lihat Hasilnya

Script akan menampilkan:
- ✅ Container yang ditemukan
- 📝 Judul produk (title)
- 💰 Harga
- 🏪 Nama toko
- ⭐ Rating
- 🛒 Terjual

---

## Langkah 2: Kirim Hasil ke Saya

### Pilih salah satu:

**Option 1: Screenshot**
1. Screenshot full console output
2. Kirim ke saya

**Option 2: Copy Text**
1. Select semua text di console
2. Copy dan paste ke chat

**Option 3: Copy Specific Section**

Cari bagian ini di output:
```
🏪 STEP 5: Mencari NAMA TOKO...
```

Copy semua text di bawahnya.

---

## Langkah 3: Saya Update Extension

Berdasarkan hasil inspection, saya akan:
1. Update selector untuk shop name
2. Update selector untuk rating
3. Update selector untuk title
4. Rebuild extension

---

## 🎯 Contoh Output yang Diharapkan

```
🔍 Shopee DOM Inspector Started...
========================================

📦 STEP 1: Mencari container produk...
✅ Found: .shopee-search-item-result__item (45 items)

📋 STEP 2: Menganalisa struktur produk pertama...

Container HTML (first 800 chars):
<div class="col-xs-2-4 shopee-search-item-result__item" data-sqe="item">
  <div class="...">
    <a href="/product-123456789/987654321">
      <div class="...">
        <div class="shop-name-class-xyz">Toko ABC</div>
        ...
      </div>
    </a>
  </div>
</div>
...

📝 STEP 3: Mencari JUDUL produk...
Title candidates:
1. [A] product-link-class
   Text: Kondum Murah Berkualitas...

💰 STEP 4: Mencari HARGA produk...
1. [SPAN] price-class-xyz
   Price: 6100
   Text: 6.100

🏪 STEP 5: Mencari NAMA TOKO...
Shop candidates:
1. [DIV] shop-name-new-class
   Text: Toko ABC

All text elements (possible shop names):
1. Toko ABC
   Class: shop-name-new-class
2. Jakarta
   Class: location-class

⭐ STEP 6: Mencari RATING produk...
Rating candidates:
1. [SPAN] rating-star-class
   Text: 4.9
   ⭐ RATING FOUND: 4.9
```

---

## ❓ Jika Script Error

Jika muncul error:
```
Uncaught SyntaxError: Unexpected token
```

**Solusi:**
1. Pastikan copy PASTI seluruh script
2. Jangan ada yang terpotong
3. Paste di console Shopee (bukan console extension)

---

## 🚀 Setelah Saya Dapat Info

Setelah Anda kirim hasil inspection, saya akan:

1. ✅ Update extension dengan selector terbaru
2. ✅ Rebuild extension
3. ✅ Test di environment saya
4. ✅ Kirim extension yang sudah diperbaiki

**Estimasi waktu:** 10-15 menit setelah dapat info

---

**Silakan jalankan script sekarang dan kirim hasilnya!** 🚀
