// ============================================================
// AI News Pulse — Background Service Worker
// ============================================================
// Minimal service worker required by Manifest V3.
// Gemini API calls are now handled directly in popup.js
// for maximum reliability.
// ============================================================

// Log when the service worker starts
console.log('[AI News Pulse] Background service worker initialized');

// Handle cache-clear request from popup (optional utility)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'CLEAR_CACHE') {
    chrome.storage.local.clear()
      .then(() => sendResponse({ success: true }))
      .catch(() => sendResponse({ success: false }));
    return true;
  }
});
