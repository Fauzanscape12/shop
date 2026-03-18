/**
 * Error Catcher untuk Debug
 * Menangkap semua error dan menampilkan detail lengkap
 */

import type { PlasmoCSConfig } from "plasmo";

export const config: PlasmoCSConfig = {
  matches: ["https://shopee.co.id/*"]
};

console.log('🔧 Error Catcher Loaded');

// Tangkap uncaught errors
window.addEventListener('error', (event) => {
  console.error('═══════════════════════════════════════════════════════');
  console.error('❌ UNCAUGHT ERROR DETECTED');
  console.error('═══════════════════════════════════════════════════════');
  console.error('Message:', event.message);
  console.error('Filename:', event.filename);
  console.error('Line:', event.lineno);
  console.error('Column:', event.colno);
  console.error('Error Object:', event.error);
  console.error('Stack:', event.error?.stack);
  console.error('═══════════════════════════════════════════════════════\n');

  // Simpan ke window untuk debug
  (window as any).lastError = {
    message: event.message,
    filename: event.filename,
    line: event.lineno,
    column: event.colno,
    stack: event.error?.stack,
    timestamp: new Date().toISOString()
  };
});

// Tangkap promise rejections
window.addEventListener('unhandledrejection', (event) => {
  console.error('═══════════════════════════════════════════════════════');
  console.error('❌ UNHANDLED PROMISE REJECTION');
  console.error('═══════════════════════════════════════════════════════');
  console.error('Reason:', event.reason);
  console.error('Stack:', event.reason?.stack);
  console.error('═══════════════════════════════════════════════════════\n');

  // Simpan ke window untuk debug
  (window as any).lastPromiseRejection = {
    reason: event.reason,
    stack: event.reason?.stack,
    timestamp: new Date().toISOString()
  };
});

// Intercept console.error untuk memastikan semua error terekam
const originalError = console.error;
console.error = function(...args) {
  originalError.apply(console, args);

  // Simpan error terakhir
  if (args.length > 0) {
    (window as any).lastConsoleError = {
      args: args.map(arg => {
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      }),
      timestamp: new Date().toISOString()
    };
  }
};

console.log('✅ Error Catcher Ready - Semua error akan ditangkap dan ditampilkan lengkap');

export default function ErrorCatcher() {
  return null;
}
