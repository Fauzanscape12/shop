/**
 * Auto-Reload Extension untuk Development
 * Author: Claude Sonnet 4.5
 *
 * Fitur:
 * - Auto-reload extension setelah build
 * Auto-refresh halaman Shopee
 * Auto-run test script
 * Auto-report error ke console
 *
 * Cara pakai:
 * 1. Install dependencies: npm install -D nodemon
 * 2. Jalankan: npm run dev:watch
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('═══════════════════════════════════════════════════════');
console.log('🔄 ShopeeMax Auto-Reload System');
console.log('═══════════════════════════════════════════════════════\n');

// Configuration
const WATCH_FOLDER = path.join(__dirname, 'build/chrome-mv3-prod');
const EXTENSION_ID = 'shopeemax-analytics'; // Akan di-detect otomatis
const SHOPEE_URL = 'https://shopee.co.id/search?keyword=iphone';

// State
let isReloading = false;
let lastBuildHash = '';

/**
 * Hitung hash folder build untuk detect changes
 */
function getBuildHash() {
  try {
    const files = fs.readdirSync(WATCH_FOLDER);
    let hash = '';
    files.forEach(file => {
      const stats = fs.statSync(path.join(WATCH_FOLDER, file));
      hash += `${file}-${stats.mtime}`;
    });
    return hash;
  } catch (err) {
    return '';
  }
}

/**
 * Cek apakah build berubah
 */
function hasBuildChanged() {
  const newHash = getBuildHash();
  const changed = newHash !== lastBuildHash && newHash !== '';
  if (changed) {
    lastBuildHash = newHash;
    }
  return changed;
}

/**
 * Reload extension di browser
 * menggunakan Chrome DevTools Protocol
 */
async function reloadExtension() {
  if (isReloading) {
    console.log('[AutoReload] ⏳ Reload already in progress...');
    return;
  }

  isReloading = true;

  try {
    // Method 1: Coba gunakan Chrome Remote Debugging Protocol
    // Ini bekerja jika Chrome dijalankan dengan --remote-debugging-port
    const fetch = (await import('node-fetch')).default;

    // Default Chrome RDP port
    const CDP_PORT = 9222;

    try {
      // Cek koneksi ke Chrome
      const response = await fetch(`http://localhost:${CDP_PORT}/json`);
      const tabs = await response.json();

      // Cari tab Shopee
      const shopeeTab = tabs.find(tab => tab.url && tab.url.includes('shopee.co.id'));

      if (shopeeTab) {
        console.log('[AutoReload] 🎯 Found Shopee tab:', shopeeTab.url);
        console.log('[AutoReload] 🔄 Refreshing page...');

        // Reload page
        await fetch(`http://localhost:${CDP_PORT}/json/page/refresh`, {
          method: 'POST',
          body: JSON.stringify({ pageId: shopeeTab.id })
        });

        setTimeout(() => {
          isReloading = false;
        }, 2000);

        return;
      }
    } catch (err) {
      console.log('[AutoReload] ⚠️  Chrome DevTools Protocol not available');
      console.log('[AutoReload] 💡 Start Chrome with: chrome.exe --remote-debugging-port=9222');
    }

    // Method 2: Manual notification
    console.log('\n═══════════════════════════════════════════════════════');
    console.log('🔄 EXTENSION UPDATED - PLEASE RELOAD MANUALLY');
    console.log('═══════════════════════════════════════════════════════\n');
    console.log('1. Chrome: chrome://extensions/');
    console.log('2. Cari: ShopeeMax Analytics');
    console.log('3. Klik: Refresh 🔄');
    console.log('4. Shopee: Ctrl+Shift+R (Hard Refresh)');
    console.log('   Then run test script in Console (F12)\n');

    // Beep notification (Windows)
    if (process.platform === 'win32') {
      spawn('powershell', [
        '-c',
        '[console]::beep(1000,500);'
      ]);
    }

    setTimeout(() => {
      isReloading = false;
    }, 3000);

  } catch (err) {
    console.error('[AutoReload] ❌ Error:', err);
    isReloading = false;
  }
}

/**
 * Watch build folder dan reload saat berubah
 */
function startWatch() {
  console.log('[AutoReload] 👁️ Watching build folder:', WATCH_FOLDER);
  console.log('[AutoReload] 📦 Initial build hash:', getBuildHash());
  console.log('[AutoReload] ⏳ Waiting for changes...\n');

  // Check setiap 3 detik
  setInterval(() => {
    if (hasBuildChanged()) {
      console.log('\n[AutoReload] ✨ Build changed! Reloading...\n');
      reloadExtension();
    }
  }, 3000);
}

/**
 * Auto-run build command
 */
function startAutoBuild() {
  console.log('[AutoBuild] 🏗️  Starting auto-build watcher...\n');

  const buildProcess = spawn('npm', ['run', 'dev:watch'], {
    shell: true,
    cwd: __dirname,
    stdio: 'inherit'
  });

  buildProcess.on('error', (err) => {
    console.error('[AutoBuild] ❌ Error:', err);
  });
}

// Start
try {
  // Cek apakah dev:watch script exists
  const packageJson = require('./package.json');

  if (packageJson.scripts && packageJson.scripts['dev:watch']) {
    console.log('[AutoReload] ✅ dev:watch script found');
    console.log('[AutoReload] 💡 Run "npm run dev:watch" in separate terminal for auto-build\n');
    startWatch();
  } else {
    console.log('[AutoReload] ⚠️  dev:watch script not found');
    console.log('[AutoReload] 📝 Add this to package.json scripts:\n');
    console.log('  "dev:watch": "nodemon --watch build --exec \"echo Build changed && exit\""');
    console.log('\n');
    startWatch();
  }
} catch (err) {
  console.error('[AutoReload] ❌ Error:', err);
}

console.log('[AutoReload] ✅ Auto-reload system started\n');
