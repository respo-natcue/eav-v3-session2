// ============================================================
// AI News Pulse — Configuration
// ============================================================
// This file contains non-sensitive configuration constants.
//
// SECURITY NOTE: The Gemini API key is NO LONGER stored here.
// It is provided by the user at runtime through the popup UI
// and stored encrypted in chrome.storage.local.
// ============================================================

// Gemini model to use
export const GEMINI_MODEL = "gemini-flash-latest";

// Gemini API base URL
export const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Cache TTL in milliseconds (30 minutes)
export const CACHE_TTL = 30 * 60 * 1000;

// Number of top stories to scan from HN
export const STORIES_TO_SCAN = 60;

// Number of AI stories to display
export const AI_STORIES_TO_SHOW = 5;
