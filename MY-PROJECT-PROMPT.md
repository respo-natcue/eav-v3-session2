Role: Software engineer
Context: Build a Chrome extension that can give summary and key points from top 5 AI news only.

Follow the instructions below:

1. Here is the general tech news link: https://news.ycombinator.com/news/
2. Read the headline of the news and check if it is related to AI.
3. Filter those AI news only and get top 5 AI news.
4. For each news, get the summary and key points.
5. Display the summary and key points in a popup window.
6. Format it nicely and make it user friendly.
7. Apply beautiful UI and UX.
8. Use the latest technology stack.
9. Make it fun way.

Consider: Document everything properly about the project.
After build the extension, validate everything as expected.
Finally: Give summary about the project and how to use it.

---

### Architectural & Implementation Updates (Session 1):

- **API Integration**:
  - Use the Gemini API (`gemini-flash-latest`) to generate summaries and key points.
  - Execute API calls directly in `popup.js` (no background service workers for API calls) to eliminate brittle message-passing and CORS-related issues.
  - Use a high `maxOutputTokens` limit (e.g., 8192) to prevent output truncation caused by Gemini 2.5/flash's internal thinking tokens.
  - Implement robust JSON parsing strategies: accommodate direct JSON, markdown-wrapped JSON (`json ... `), and regex recovery for truncated/incomplete JSON streams.

- **Security**:
  - **DO NOT** hardcode the Gemini API key in `.env`, `config.js`, or the source code.
  - Implement a secure settings UI where the user inputs their key at runtime.
  - Encrypt the key (e.g., XOR cipher + Base64) before storing it in `chrome.storage.local`.

- **UI/UX & Theming**:
  - Build a premium, glassmorphic UI avoiding basic templates.
  - Implement a theme switcher supporting fully customizable styles (Dark, Light, Solarized). Theme selection should persist using `chrome.storage.local`.
  - Use visual skeleton loaders while summaries are fetching.
  - Ensure CSS handles content cleanly (e.g., proper max-heights, overflow logic) without clipping dynamically generated summaries.
