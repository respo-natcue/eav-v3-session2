# 🧠 AI News Pulse — Chrome Extension

> **Get the top 5 AI news stories from Hacker News with Gemini-powered summaries and key points — beautifully presented.**

![Version](https://img.shields.io/badge/version-1.0.0-8b5cf6).
![Chrome](https://img.shields.io/badge/Chrome-Extension-06b6d4)
![Manifest](https://img.shields.io/badge/Manifest-V3-10b981)
![AI](https://img.shields.io/badge/Powered_by-Gemini_AI-ec4899)

---

## ✨ Features

- 🔍 **Smart AI Filtering** — Scans top 60 Hacker News stories and identifies AI-related content using an extensive keyword engine
- 🤖 **Gemini AI Summaries** — Each story gets a concise, AI-generated summary and 3-4 key takeaway points via Google's Gemini 2.0 Flash
- 🎨 **Premium Dark UI** — Glassmorphic design with animated gradients, smooth card animations, and micro-interactions
- ⚡ **Progressive Loading** — Cards appear instantly, summaries fill in as Gemini responds
- 💾 **Smart Caching** — Gemini responses are cached for 30 minutes to save API calls
- 🔄 **One-Click Refresh** — Get the latest stories anytime
- 🎯 **Fun Emoji Categories** — Each story gets a context-aware emoji badge (🤖🎨💻🛡️📄⚡)

---

## 📦 Tech Stack

| Technology                       | Purpose                       |
| -------------------------------- | ----------------------------- |
| **Chrome Extension Manifest V3** | Extension framework           |
| **Hacker News Firebase API**     | Real-time news data source    |
| **Google Gemini 2.0 Flash API**  | AI-powered summarization      |
| **Vanilla JS/CSS/HTML**          | Frontend (zero dependencies!) |
| **Chrome Storage API**           | Client-side caching           |

---

## 🚀 Installation

### Prerequisites

- Google Chrome browser
- A Gemini API key (get one free at [Google AI Studio](https://aistudio.google.com/apikey))

### Steps

1. **Clone or download** this repository:

   ```bash
   git clone <your-repo-url>
   cd Session-1
   ```

2. **Set up the API key**:
   - Create a `.env` file in the project root:
     ```
     GEMINI_API_KEY=your_api_key_here
     ```
   - Update `config.js` with your key (this file is gitignored):
     ```js
     export const GEMINI_API_KEY = "your_api_key_here";
     ```

3. **Load the extension in Chrome**:
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in the top right)
   - Click **"Load unpacked"**
   - Select the `Session-1` folder (this project directory)

4. **Click the extension icon** in your toolbar to see the top AI news! 🎉

---

## 🎮 How to Use

1. **Click the extension icon** (🧠 brain icon) in your Chrome toolbar
2. The popup opens and automatically:
   - Fetches the latest top stories from Hacker News
   - Filters for AI-related content
   - Sends each story to Gemini for summarization
3. **Read the summaries** — each card shows:
   - Story title (click to open the article)
   - AI-generated summary
   - Key takeaway points
   - Score, comment count, author, and time
4. **Click "Read Article"** to open the original story
5. **Click "HN Discussion"** to see the Hacker News comments
6. **Click the refresh button** (↻) to get the latest stories

---

## 🏗️ Architecture

```
Session-1/
├── manifest.json        # Chrome extension configuration (Manifest V3)
├── config.js            # API key & constants (GITIGNORED)
├── background.js        # Service worker — handles Gemini API calls
├── popup.html           # Main popup UI
├── popup.css            # Premium dark theme styles
├── popup.js             # Core logic — HN fetch, filter, render
├── icons/
│   ├── icon16.png       # Toolbar icon
│   ├── icon48.png       # Extensions page icon
│   └── icon128.png      # Chrome Web Store icon
├── .env                 # GEMINI_API_KEY (GITIGNORED)
├── .gitignore           # Ignores .env, config.js, node_modules
├── MY-PROJECT-PROMPT.md # Original project requirements
└── README.md            # This file
```

### Data Flow

```
User clicks icon
    → popup.js fetches HN /topstories.json
    → Fetches top 60 story details in parallel
    → Filters AI-related stories (keyword matching)
    → Takes top 5 AI stories
    → Renders card UI immediately
    → Sends each story to background.js via chrome.runtime.sendMessage
    → background.js calls Gemini API for each story
    → Gemini returns { summary, keyPoints }
    → background.js caches result in chrome.storage.local
    → popup.js progressively updates cards with summaries
```

---

## 🔑 API Details

### Hacker News API

- **Base URL**: `https://hacker-news.firebaseio.com/v0/`
- **Rate Limit**: None
- **Auth**: None required

### Gemini API

- **Model**: `gemini-2.0-flash`
- **Endpoint**: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`
- **Auth**: API key passed as query parameter
- **Response format**: JSON (`responseMimeType: "application/json"`)

---

## 🛡️ Security Notes

- The Gemini API key is stored in `config.js`, which is **gitignored**
- The `.env` file is also **gitignored**
- API calls are made from the **background service worker**, not the popup (more secure)
- No user data is collected or transmitted
- All external links open in new tabs with `rel="noopener noreferrer"`

---

## 📝 License

This project is for personal/educational use. Build upon it freely!

---

<p align="center">
  Made with 🧠 + ✨ by AI News Pulse
</p>
