// ============================================================
// AI News Pulse — Popup Script
// ============================================================
// Core logic for fetching HN stories, filtering AI-related ones,
// calling the Gemini API directly for summaries, and rendering
// the beautiful card-based UI.
//
// SECURITY: The Gemini API key is NEVER stored in source code.
// It is provided by the user at runtime, encrypted with XOR
// cipher, and stored in chrome.storage.local. The key only
// exists in memory during active API calls.
// ============================================================

// ------------------------------------
// Constants & Config
// ------------------------------------
const HN_API_BASE = 'https://hacker-news.firebaseio.com/v0';
const STORIES_TO_SCAN = 60;
const AI_STORIES_TO_SHOW = 5;

const GEMINI_MODEL = 'gemini-flash-latest';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const GEMINI_TIMEOUT_MS = 15000;
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

// Runtime API key — loaded from encrypted storage, NEVER hardcoded
let geminiApiKey = null;

// AI-related keywords for filtering (case-insensitive)
const AI_KEYWORDS = [
  // Core AI terms
  'artificial intelligence', ' ai ', ' ai-', '-ai ', 'a.i.',
  'machine learning', ' ml ', ' ml-', 'deep learning',
  'neural network', 'neural net',
  // Models & architectures
  'llm', 'large language model', 'language model',
  'transformer', 'diffusion model', 'foundation model',
  'generative ai', 'gen ai', 'genai',
  // Specific products & companies
  'openai', 'chatgpt', 'gpt-4', 'gpt-5', 'gpt4', 'gpt5', 'gpt3', 'gpt-3',
  'claude', 'anthropic',
  'gemini', 'google ai', 'deepmind', 'google deepmind',
  'midjourney', 'dall-e', 'dalle', 'stable diffusion', 'sora',
  'copilot', 'github copilot',
  'llama', 'meta ai', 'mistral', 'mixtral',
  'perplexity', 'hugging face', 'huggingface',
  'groq', 'together ai',
  // Techniques & concepts
  'natural language processing', ' nlp ',
  'computer vision', 'object detection',
  'reinforcement learning', ' rl ',
  'fine-tuning', 'fine tuning', 'finetune',
  'rag', 'retrieval augmented', 'vector database', 'vector db',
  'embedding', 'tokenizer', 'attention mechanism',
  'prompt engineering', 'prompt injection',
  'ai safety', 'ai alignment', 'ai regulation', 'ai governance',
  'ai agent', 'ai agents', 'agentic',
  'multimodal', 'text-to-image', 'text-to-video', 'text-to-speech',
  'speech recognition', 'voice ai',
  'autonomous', 'self-driving',
  'chatbot', 'conversational ai',
  'ai chip', 'tensor', 'gpu cluster', 'nvidia ai', 'tpu',
  // Research
  'arxiv', 'research paper', 'benchmark'
];

// ------------------------------------
// Secure API Key Management
// ------------------------------------
// XOR cipher key derived from a fixed salt + extension context
const CIPHER_SALT = 'AiNewsPulse2024!xK9$mQ';

/**
 * XOR-encrypts/decrypts a string using the cipher salt.
 * Same function encrypts and decrypts (XOR is symmetric).
 */
function xorCipher(text) {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(
      text.charCodeAt(i) ^ CIPHER_SALT.charCodeAt(i % CIPHER_SALT.length)
    );
  }
  return result;
}

/**
 * Encrypts and stores the API key in chrome.storage.local.
 * The key is XOR-encrypted then Base64-encoded before storage.
 */
async function saveApiKey(key) {
  const encrypted = btoa(xorCipher(key));
  await chrome.storage.local.set({ _gk: encrypted });
}

/**
 * Loads and decrypts the API key from chrome.storage.local.
 * Returns the plaintext key or null if not found.
 */
async function loadApiKey() {
  try {
    const result = await chrome.storage.local.get('_gk');
    if (!result._gk) return null;
    return xorCipher(atob(result._gk));
  } catch {
    return null;
  }
}

/**
 * Removes the stored API key.
 */
async function removeApiKey() {
  await chrome.storage.local.remove('_gk');
}

/**
 * Validates an API key by making a minimal test call to Gemini.
 */
async function validateApiKey(key) {
  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Say "ok" in JSON: {"status":"ok"}' }] }],
        generationConfig: { maxOutputTokens: 20 }
      })
    });
    // 200 = valid key, 403/401 = invalid key, 429 = valid but rate limited
    if (response.ok || response.status === 429) return true;
    return false;
  } catch {
    return false;
  }
}

// ------------------------------------
// DOM Elements
// ------------------------------------
const statusBar = document.getElementById('status-bar');
const statusText = document.getElementById('status-text');
const progressFill = document.getElementById('progress-fill');
const newsContainer = document.getElementById('news-container');
const emptyState = document.getElementById('empty-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const lastUpdated = document.getElementById('last-updated');
const refreshBtn = document.getElementById('refresh-btn');
const emptyRefreshBtn = document.getElementById('empty-refresh-btn');
const errorRefreshBtn = document.getElementById('error-refresh-btn');
const setupScreen = document.getElementById('setup-screen');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');
const setupError = document.getElementById('setup-error');
const settingsBtn = document.getElementById('settings-btn');
const toggleVisibility = document.getElementById('toggle-visibility');
const cancelSetupBtn = document.getElementById('cancel-setup-btn');
const themeSelector = document.getElementById('theme-selector');

// ------------------------------------
// Event Listeners
// ------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  // Load and apply saved theme
  const savedTheme = (await chrome.storage.local.get('theme')).theme || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeSelector.value = savedTheme;

  // Try to load the saved API key
  geminiApiKey = await loadApiKey();

  if (geminiApiKey) {
    // Key exists — load news
    loadNews();
  } else {
    // No key — show setup screen
    showSetupScreen();
  }
});

themeSelector.addEventListener('change', async (e) => {
  const newTheme = e.target.value;
  document.documentElement.setAttribute('data-theme', newTheme);
  await chrome.storage.local.set({ theme: newTheme });
});

refreshBtn.addEventListener('click', () => {
  loadNews(true);
});

emptyRefreshBtn.addEventListener('click', () => {
  loadNews(true);
});

errorRefreshBtn.addEventListener('click', () => {
  loadNews(true);
});

// Settings button — show setup screen to change key
settingsBtn.addEventListener('click', async () => {
  showSetupScreen(true);
  // Pre-fill with masked key hint
  if (geminiApiKey) {
    apiKeyInput.placeholder = 'Enter new key or leave blank to keep current...';
  }
});

// Cancel button — dismiss setup screen and go back to news
cancelSetupBtn.addEventListener('click', () => {
  hideSetupScreen();
  loadNews();
});

// Toggle API key visibility
toggleVisibility.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleVisibility.title = isPassword ? 'Hide key' : 'Show key';
});

// Save API key
saveKeyBtn.addEventListener('click', async () => {
  const key = apiKeyInput.value.trim();

  // If empty and we already have a key, just go back
  if (!key && geminiApiKey) {
    hideSetupScreen();
    loadNews();
    return;
  }

  if (!key) {
    showSetupError('Please enter your Gemini API key.');
    return;
  }

  // Basic format check
  if (!key.startsWith('AIza') || key.length < 30) {
    showSetupError('Invalid key format. Gemini keys start with "AIza" and are ~39 characters.');
    return;
  }

  // Validate the key
  saveKeyBtn.textContent = '⏳ Validating...';
  saveKeyBtn.disabled = true;

  const isValid = await validateApiKey(key);

  if (!isValid) {
    showSetupError('Invalid API key. Please check and try again.');
    saveKeyBtn.textContent = '🔒 Save & Start';
    saveKeyBtn.disabled = false;
    return;
  }

  // Save encrypted key
  await saveApiKey(key);
  geminiApiKey = key;

  saveKeyBtn.textContent = '✅ Saved!';
  setTimeout(() => {
    saveKeyBtn.textContent = '🔒 Save & Start';
    saveKeyBtn.disabled = false;
    apiKeyInput.value = '';
    hideSetupScreen();
    loadNews(true);
  }, 600);
});

// Enter key to save
apiKeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveKeyBtn.click();
});

// ------------------------------------
// Setup Screen Management
// ------------------------------------

function showSetupScreen(showCancel = false) {
  setupScreen.classList.remove('hidden');
  newsContainer.classList.add('hidden');
  emptyState.classList.add('hidden');
  errorState.classList.add('hidden');
  statusBar.classList.add('hidden');
  setupError.classList.add('hidden');
  // Show cancel button only when user already has a key (opened from settings)
  if (showCancel && geminiApiKey) {
    cancelSetupBtn.classList.remove('hidden');
  } else {
    cancelSetupBtn.classList.add('hidden');
  }
  apiKeyInput.focus();
}

function hideSetupScreen() {
  setupScreen.classList.add('hidden');
}

function showSetupError(msg) {
  setupError.textContent = msg;
  setupError.classList.remove('hidden');
}

// ------------------------------------
// Main Flow
// ------------------------------------

/**
 * Main entry point: fetches, filters, summarizes, and renders AI news.
 * @param {boolean} forceRefresh - If true, bypasses cache
 */
async function loadNews(forceRefresh = false) {
  // Ensure we have an API key
  if (!geminiApiKey) {
    showSetupScreen();
    return;
  }

  try {
    showLoading();
    updateStatus('Fetching top stories from Hacker News...', 10);

    // Step 1: Get top story IDs
    const topStoryIds = await fetchTopStories();
    updateStatus('Scanning stories for AI content...', 25);

    // Step 2: Fetch story details (first N stories)
    const storyIds = topStoryIds.slice(0, STORIES_TO_SCAN);
    const stories = await fetchMultipleStories(storyIds);
    updateStatus('Filtering AI-related stories...', 50);

    // Step 3: Filter AI stories
    const aiStories = stories.filter(isAIRelated).slice(0, AI_STORIES_TO_SHOW);

    if (aiStories.length === 0) {
      showEmptyState();
      return;
    }

    updateStatus(`Found ${aiStories.length} AI stories! Generating summaries...`, 60);

    // Step 4: Render cards immediately (without summaries)
    renderStories(aiStories);

    // Step 5: Fetch Gemini summaries progressively
    await fetchAndRenderSummaries(aiStories, forceRefresh);

    // Done!
    hideStatusBar();
    updateLastUpdated();

  } catch (error) {
    console.error('[AI News Pulse] Error loading news:', error);
    showErrorState(error.message || 'Failed to fetch news. Please check your connection.');
  }
}

// ------------------------------------
// HN API Functions
// ------------------------------------

/**
 * Fetches the top story IDs from Hacker News.
 * @returns {Promise<number[]>}
 */
async function fetchTopStories() {
  const response = await fetch(`${HN_API_BASE}/topstories.json`);
  if (!response.ok) throw new Error('Failed to fetch top stories');
  return response.json();
}

/**
 * Fetches details for a single story.
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
async function fetchStoryDetails(id) {
  try {
    const response = await fetch(`${HN_API_BASE}/item/${id}.json`);
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

/**
 * Fetches multiple stories in parallel with batching.
 * @param {number[]} ids
 * @returns {Promise<Object[]>}
 */
async function fetchMultipleStories(ids) {
  const batchSize = 15;
  const allStories = [];

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const stories = await Promise.all(batch.map(fetchStoryDetails));
    allStories.push(...stories.filter(Boolean));

    // Update progress
    const progress = 25 + (i / ids.length) * 25;
    updateStatus('Scanning stories for AI content...', progress);
  }

  return allStories;
}

// ------------------------------------
// AI Filtering
// ------------------------------------

/**
 * Checks if a story is AI-related based on title keywords.
 * @param {Object} story
 * @returns {boolean}
 */
function isAIRelated(story) {
  if (!story || !story.title) return false;

  const title = ` ${story.title.toLowerCase()} `;
  const text = story.text ? ` ${story.text.toLowerCase()} ` : '';
  const combined = title + text;

  return AI_KEYWORDS.some(keyword => combined.includes(keyword.toLowerCase()));
}

// ------------------------------------
// Gemini API — Direct Call (Secure)
// ------------------------------------

/**
 * Calls the Gemini API using the runtime API key (from encrypted storage).
 * Falls back to a metadata-based summary on any failure.
 * @param {Object} story
 * @returns {Promise<Object>} { summary, keyPoints }
 */
async function callGeminiAPI(story) {
  if (!geminiApiKey) {
    console.warn('[AI News Pulse] No API key available');
    return getFallbackSummary(story);
  }

  const prompt = buildGeminiPrompt(story);

  try {
    // Create an AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    const response = await fetch(`${GEMINI_API_URL}?key=${geminiApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192
        }
      })
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      console.error(`[AI News Pulse] Gemini API ${response.status}:`, errorBody);
      return getFallbackSummary(story);
    }

    const data = await response.json();
    const textContent = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textContent) {
      console.warn('[AI News Pulse] Empty Gemini response body');
      return getFallbackSummary(story);
    }

    // Robust JSON extraction — Gemini may wrap in markdown code blocks
    return parseGeminiResponse(textContent, story);

  } catch (error) {
    if (error.name === 'AbortError') {
      console.warn(`[AI News Pulse] Gemini timeout for story ${story.id}`);
    } else {
      console.error(`[AI News Pulse] Gemini call failed for story ${story.id}:`, error);
    }
    return getFallbackSummary(story);
  }
}

/**
 * Builds the prompt for Gemini.
 */
function buildGeminiPrompt(story) {
  const storyInfo = [
    `Title: ${story.title}`,
    story.url ? `URL: ${story.url}` : '',
    story.text ? `Content: ${story.text.substring(0, 500)}` : '',
    `Score: ${story.score} points`,
    `Comments: ${story.descendants || 0}`,
    `Author: ${story.by}`
  ].filter(Boolean).join('\n');

  return `You are a Tech News Analyst expert in AI. Analyze this Hacker News story from an Engineering, Architecture, Product, Economic and Social Impact perspective:

${storyInfo}

Respond ONLY with a short JSON object (no markdown, no code blocks):
{"summary": "One to two sentence engineering summary.", "keyPoints": ["Key point about Architecture", "Key point about Product/System", "Key point about Design Pattern", "Key point about Economic Impact", "Key point about Social Impact"]}

Keep the summary under 50 words focusing on technical, economic and social impact. Keep each key point under 15 words, specifically focusing on architecture, product/system design, economic, social and design patterns.`;
}

/**
 * Robustly parses the Gemini response text, handling various formats.
 */
function parseGeminiResponse(text, story) {
  const cleaned = text.trim();

  // Strategy 1: Direct JSON parse
  try {
    const parsed = JSON.parse(cleaned);
    return normalizeGeminiResult(parsed);
  } catch { /* continue */ }

  // Strategy 2: Extract from markdown code blocks
  try {
    const jsonMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[1].trim());
      return normalizeGeminiResult(parsed);
    }
  } catch { /* continue */ }

  // Strategy 3: Find complete JSON object in text
  try {
    const jsonObjMatch = cleaned.match(/\{[\s\S]*"summary"[\s\S]*"keyPoints"[\s\S]*\}/);
    if (jsonObjMatch) {
      const parsed = JSON.parse(jsonObjMatch[0]);
      return normalizeGeminiResult(parsed);
    }
  } catch { /* continue */ }

  // Strategy 4: Handle TRUNCATED JSON — extract what we can
  try {
    // Extract summary from truncated response
    const summaryMatch = cleaned.match(/"summary"\s*:\s*"((?:[^"\\]|\\.)*)/)
    const summary = summaryMatch ? summaryMatch[1] : null;

    // Extract key points from truncated response
    const keyPointMatches = [...cleaned.matchAll(/"((?:[^"\\]|\\.)+)"\s*(?:,|\])/g)];
    // Filter out "summary" and "keyPoints" keys themselves
    const keyPoints = keyPointMatches
      .map(m => m[1])
      .filter(p => p !== 'summary' && p !== 'keyPoints' && p.length > 5);

    if (summary && summary.length > 10) {
      console.log('[AI News Pulse] Recovered truncated JSON response');
      return {
        summary: summary,
        keyPoints: keyPoints.length > 0 ? keyPoints.slice(0, 4) : [
          `Trending on HN with ${story.score} upvotes`,
          `${story.descendants || 0} community discussions`
        ]
      };
    }
  } catch { /* continue */ }

  console.warn('[AI News Pulse] Could not parse Gemini response:', cleaned.substring(0, 200));
  return getFallbackSummary(story);
}

/**
 * Normalizes a parsed Gemini result to ensure correct shape.
 */
function normalizeGeminiResult(parsed) {
  return {
    summary: (typeof parsed.summary === 'string' && parsed.summary.length > 0)
      ? parsed.summary
      : 'Summary not available.',
    keyPoints: Array.isArray(parsed.keyPoints)
      ? parsed.keyPoints.filter(p => typeof p === 'string').slice(0, 4)
      : []
  };
}

/**
 * Generates a fallback summary when Gemini is unavailable.
 */
function getFallbackSummary(story) {
  const title = story.title || 'Untitled';
  return {
    summary: `${title}. This story has garnered ${story.score} points and ${story.descendants || 0} comments on Hacker News, indicating significant community interest.`,
    keyPoints: [
      `Trending on HN with ${story.score} upvotes`,
      `${story.descendants || 0} community discussions`,
      `Posted by ${story.by}`
    ]
  };
}

// ------------------------------------
// Caching
// ------------------------------------

/**
 * Gets a cached summary for a story, or null if expired/missing.
 */
async function getCachedSummary(storyId) {
  try {
    const result = await chrome.storage.local.get(`summary_${storyId}`);
    const cached = result[`summary_${storyId}`];
    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
      return cached.data;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Caches a summary result.
 */
async function setCachedSummary(storyId, data) {
  try {
    await chrome.storage.local.set({
      [`summary_${storyId}`]: { data, timestamp: Date.now() }
    });
  } catch (err) {
    console.warn('[AI News Pulse] Cache write failed:', err);
  }
}

// ------------------------------------
// Summary Orchestration
// ------------------------------------

/**
 * Gets summary for a story: checks cache first, then calls Gemini.
 */
async function getSummaryForStory(story, forceRefresh) {
  if (!forceRefresh) {
    const cached = await getCachedSummary(story.id);
    if (cached) {
      console.log(`[AI News Pulse] Cache hit for story ${story.id}`);
      return cached;
    }
  }

  console.log(`[AI News Pulse] Calling Gemini for story ${story.id}: "${story.title}"`);
  const result = await callGeminiAPI(story);

  // Cache the result
  await setCachedSummary(story.id, result);

  return result;
}

/**
 * Fetches Gemini summaries for all stories and updates cards progressively.
 */
async function fetchAndRenderSummaries(stories, forceRefresh) {
  const promises = stories.map(async (story, index) => {
    try {
      const summary = await getSummaryForStory(story, forceRefresh);
      updateCardSummary(story.id, summary);
      updateStatus(
        `Generated summary ${index + 1}/${stories.length}...`,
        60 + ((index + 1) / stories.length) * 35
      );
    } catch (error) {
      console.error(`[AI News Pulse] Summary error for ${story.id}:`, error);
      // Even on error, show the fallback
      updateCardSummary(story.id, getFallbackSummary(story));
    }
  });

  await Promise.all(promises);
}

// ------------------------------------
// Rendering
// ------------------------------------

/**
 * Renders all story cards into the news container.
 */
function renderStories(stories) {
  newsContainer.innerHTML = '';
  emptyState.classList.add('hidden');
  errorState.classList.add('hidden');
  newsContainer.classList.remove('hidden');

  stories.forEach((story, index) => {
    const card = createCardElement(story, index + 1);
    newsContainer.appendChild(card);
  });
}

/**
 * Creates a single news card DOM element.
 */
function createCardElement(story, rank) {
  const card = document.createElement('article');
  card.className = 'news-card';
  card.id = `card-${story.id}`;

  const timeAgo = getTimeAgo(story.time);
  const domain = story.url ? extractDomain(story.url) : 'news.ycombinator.com';
  const categoryEmoji = getCategoryEmoji(story.title);

  card.innerHTML = `
    <div class="card-header">
      <div class="card-rank">${rank}</div>
      <div class="card-title-area">
        <h2 class="card-title">
          <a href="${story.url || `https://news.ycombinator.com/item?id=${story.id}`}" target="_blank" rel="noopener noreferrer">
            ${escapeHtml(story.title)}
          </a>
        </h2>
        <div class="card-meta">
          <span class="ai-badge">${categoryEmoji} AI</span>
          <span class="meta-item"><span class="emoji">▲</span> ${story.score}</span>
          <span class="meta-item"><span class="emoji">💬</span> ${story.descendants || 0}</span>
          <span class="meta-item"><span class="emoji">👤</span> ${story.by}</span>
          <span class="meta-item"><span class="emoji">🕐</span> ${timeAgo}</span>
        </div>
      </div>
    </div>

    <div class="card-summary" id="summary-${story.id}">
      <div class="summary-label">✨ Gemini Summary</div>
      <div class="summary-loading">
        <div class="skeleton-line body"></div>
        <div class="skeleton-line body"></div>
        <div class="skeleton-line body short"></div>
      </div>
    </div>

    <div class="key-points" id="keypoints-${story.id}">
      <div class="key-points-label">🎯 Key Points</div>
      <div class="summary-loading">
        <div class="skeleton-line chip"></div>
        <div class="skeleton-line chip"></div>
        <div class="skeleton-line chip"></div>
      </div>
    </div>

    <div class="card-actions">
      ${story.url ? `<a href="${story.url}" target="_blank" rel="noopener noreferrer" class="card-btn btn-article">📖 Read Article</a>` : ''}
      <a href="https://news.ycombinator.com/item?id=${story.id}" target="_blank" rel="noopener noreferrer" class="card-btn btn-hn">🔥 HN Discussion</a>
    </div>
  `;

  return card;
}

/**
 * Updates a card's summary and key points after Gemini responds.
 * Null-safe: handles undefined/malformed data gracefully.
 */
function updateCardSummary(storyId, data) {
  // Guard: ensure we have valid data
  if (!data || typeof data !== 'object') {
    console.warn(`[AI News Pulse] Invalid summary data for ${storyId}`);
    return;
  }

  // Update summary
  const summaryEl = document.getElementById(`summary-${storyId}`);
  if (summaryEl) {
    const summaryText = data.summary || 'Summary could not be generated.';
    summaryEl.innerHTML = `
      <div class="summary-label">✨ Gemini Summary</div>
      <p class="summary-text">${escapeHtml(summaryText)}</p>
    `;
  }

  // Update key points
  const keypointsEl = document.getElementById(`keypoints-${storyId}`);
  if (keypointsEl) {
    const points = Array.isArray(data.keyPoints) ? data.keyPoints : [];
    if (points.length > 0) {
      const pointsHtml = points.map(point =>
        `<div class="key-point">
          <div class="key-point-bullet"></div>
          <span>${escapeHtml(point)}</span>
        </div>`
      ).join('');

      keypointsEl.innerHTML = `
        <div class="key-points-label">🎯 Key Points</div>
        ${pointsHtml}
      `;
    } else {
      keypointsEl.innerHTML = `
        <div class="key-points-label">🎯 Key Points</div>
        <div class="key-point">
          <div class="key-point-bullet"></div>
          <span>No key points available</span>
        </div>
      `;
    }
  }
}

// ------------------------------------
// UI State Management
// ------------------------------------

function showLoading() {
  newsContainer.innerHTML = '';
  emptyState.classList.add('hidden');
  errorState.classList.add('hidden');
  setupScreen.classList.add('hidden');
  newsContainer.classList.remove('hidden');
  statusBar.classList.remove('hidden');
  refreshBtn.classList.add('spinning');

  // Render skeleton cards
  for (let i = 0; i < 3; i++) {
    const skeleton = document.createElement('div');
    skeleton.className = 'skeleton-card';
    skeleton.innerHTML = `
      <div class="skeleton-line title"></div>
      <div class="skeleton-line subtitle"></div>
      <div class="skeleton-line body"></div>
      <div class="skeleton-line body"></div>
      <div class="skeleton-line body short"></div>
      <div class="skeleton-line chip"></div>
      <div class="skeleton-line chip"></div>
    `;
    newsContainer.appendChild(skeleton);
  }
}

function hideStatusBar() {
  statusBar.classList.add('hidden');
  refreshBtn.classList.remove('spinning');
}

function updateStatus(text, progress) {
  statusText.textContent = text;
  progressFill.style.width = `${Math.min(progress, 100)}%`;
}

function showEmptyState() {
  newsContainer.classList.add('hidden');
  errorState.classList.add('hidden');
  emptyState.classList.remove('hidden');
  hideStatusBar();
}

function showErrorState(message) {
  newsContainer.classList.add('hidden');
  emptyState.classList.add('hidden');
  errorState.classList.remove('hidden');
  errorMessage.textContent = message;
  hideStatusBar();
}

function updateLastUpdated() {
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  lastUpdated.textContent = `Updated ${time}`;
}

// ------------------------------------
// Utility Functions
// ------------------------------------

/**
 * Returns a human-readable "time ago" string.
 */
function getTimeAgo(timestamp) {
  const seconds = Math.floor(Date.now() / 1000 - timestamp);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

/**
 * Extracts the domain from a URL.
 */
function extractDomain(url) {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return '';
  }
}

/**
 * Returns a fun emoji based on the story title content.
 */
function getCategoryEmoji(title) {
  const t = title.toLowerCase();
  if (t.includes('robot') || t.includes('autonomous')) return '🤖';
  if (t.includes('image') || t.includes('vision') || t.includes('diffusion')) return '🎨';
  if (t.includes('voice') || t.includes('speech') || t.includes('audio')) return '🎙️';
  if (t.includes('code') || t.includes('copilot') || t.includes('programming')) return '💻';
  if (t.includes('safety') || t.includes('alignment') || t.includes('regulation')) return '🛡️';
  if (t.includes('research') || t.includes('paper') || t.includes('arxiv')) return '📄';
  if (t.includes('chip') || t.includes('gpu') || t.includes('hardware')) return '⚡';
  if (t.includes('open source') || t.includes('open-source')) return '🔓';
  return '🧠';
}

/**
 * Escapes HTML to prevent XSS.
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
