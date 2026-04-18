import type { PlasmoCSConfig } from 'plasmo';

export const config: PlasmoCSConfig = {
  matches: [
    'https://shopee.co.id/*'
  ],
  all_frames: false,
  run_at: 'document_start',
};

// Content script runs in ISOLATED world at document_start.
// It asks the background to inject interceptor into MAIN world via chrome.scripting.executeScript.
// This bypasses page CSP entirely.

chrome.runtime.sendMessage({ action: 'injectInterceptor' }, () => {
  if (chrome.runtime.lastError) {
    // Service worker might be waking up — retry
    setTimeout(() => {
      chrome.runtime.sendMessage({ action: 'injectInterceptor' }, () => {
        void chrome.runtime.lastError;
      });
    }, 500);
  }
});
