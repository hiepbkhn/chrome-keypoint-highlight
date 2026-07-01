# Keypoint Highlight — Chrome Extension Specification

## 1. Overview

A Manifest V3 Chrome extension that uses Nvidia NIM LLM APIs to:
- Extract key topics from the current page's content.
- Let the user pick one topic and highlight all related phrases on the page (yellow background).

---

## 2. Architecture

```
┌──────────────────────────────────────────────────────┐
│                     Browser                          │
│  ┌──────────┐   ┌────────────┐   ┌─────────────────┐ │
│  │  Popup   │◄─►│ Background │◄─►│  Content Script │ │
│  │ popup.*  │   │  worker.js │   │  content.js     │ │
│  └──────────┘   └─────┬──────┘   └─────────────────┘ │
│                       │                              │
│              chrome.storage.sync                     │
│              (API key, model name)                   │
└───────────────────────┼──────────────────────────────┘
                        │ HTTPS
                 ┌──────▼──────┐
                 │ Nvidia NIM  │
                 │  API        │
                 │ api.nvidia. │
                 │ com/v1/     │
                 └─────────────┘
```

### Layers

| Layer | Files | Responsibility |
|---|---|---|
| Popup | `popup.html`, `popup.js`, `popup.css` | UI for triggering extraction, displaying topics, selecting a topic |
| Background | `background.js` (service worker) | Proxies all NIM API calls (keeps API key secure) |
| Content | `content.js` | Extracts page text, highlights DOM phrases |
| Storage | `chrome.storage.sync` | Persists API key and model name |
| Config | `options.html`, `options.js` | Dedicated page for entering API key + model |

---

## 3. Manifest — `manifest.json`

```json
{
  "manifest_version": 3,
  "name": "Keypoint Highlight",
  "version": "1.0",
  "permissions": ["activeTab", "storage", "scripting"],
  "host_permissions": ["https://api.nvidia.com/*"],
  "action": { "default_popup": "popup.html" },
  "background": { "service_worker": "background.js" },
  "options_page": "options.html",
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["content.js"]
  }]
}
```

---

## 4. Nvidia NIM API Integration

### Endpoint
```
POST https://api.nvidia.com/v1/chat/completions
```

### Headers
```
Authorization: Bearer <user-api-key>
Content-Type: application/json
```

### Request body shape (OpenAI-compatible)
```json
{
  "model": "<user-configured-model>",
  "messages": [
    {"role": "system", "content": "..."},
    {"role": "user", "content": "..."}
  ],
  "temperature": 0.3,
  "max_tokens": 1024
}
```

### Two API calls per flow

#### Call A — Topic Extraction

**System prompt:** `"Extract 3-7 key topics from the text below. Return only a JSON array of strings, no other text. Example: ["Topic 1", "Topic 2"]"`

**User message:** the page text (truncated to ~6000 chars to fit context).

**Response parsing:** `JSON.parse(response.choices[0].message.content)` — expected to be a `string[]`.

**Error handling:** If parse fails, retry once; if still fails, show error in popup.

#### Call B — Phrase Highlighting

**System prompt:** `"Given the following text, find all phrases that relate to the topic "{topic}". Return only a JSON array of the exact string matches, no other text. Example: ["phrase 1", "phrase 2"]"`

**User message:** the page text.

**Response parsing:** Same as Call A — expected `string[]`.

---

## 5. Components Detail

### 5.1 Popup (`popup.html` / `popup.js` / `popup.css`)

**Layout:**

```
┌─────────────────────────┐
│  🔑 Keypoint Highlight  │
│                         │
│  API Key: [____________]│
│  Model:  [____________] │
│                         │
│  [Extract Topics]       │
│                         │
│  ── Topics ──           │
│  ○ Quantum computing    │
│  ○ Neural networks      │
│  ○ Data pipelines       │
│                         │
│  [Highlight Selected]   │
│  [Clear Highlights]     │
│                         │
│  Status: ✓ Ready        │
└─────────────────────────┘
```

**States:**

| State | UI |
|---|---|
| No config | Show API key + model inputs. "Extract Topics" disabled until both filled. |
| Loading | Disable button, show spinner / "Extracting..." |
| Topics ready | Radio-button list of topics. Enable "Highlight Selected". |
| Highlighting | "Highlighting..." spinner |
| Done | "Done — N phrases highlighted" |
| Error | Red status message with error detail |

**Logic:**

1. On popup open, read API key + model from `chrome.storage.sync` and pre-fill inputs.
2. "Extract Topics" button → sends `{action: "extractTopics"}` to content script.
3. Content script replies with page text → popup sends to background for Call A.
4. On response → render topic radio list.
5. "Highlight Selected" → sends topic name to content script via `{action: "highlightTopic", topic: "..."}`.
6. Content script calls background for Call B, then highlights matches.
7. "Clear Highlights" → sends `{action: "clearHighlights"}` to content script.

### 5.2 Background Service Worker (`background.js`)

A stateless relay — every incoming message is a NIM API call request.

**Message handler:**

```typescript
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "nimCall") {
    callNim(message.messages, message.model)
      .then(sendResponse)
      .catch(error => sendResponse({ error: error.message }));
    return true; // keep channel open for async
  }
});
```

`callNim()` reads API key from storage, constructs fetch to `https://api.nvidia.com/v1/chat/completions`, returns parsed JSON.

### 5.3 Content Script (`content.js`)

**Text extraction:**

```javascript
function getPageText() {
  const article = document.querySelector("article");
  const main = document.querySelector("main");
  const body = document.body;
  return (article || main || body).innerText.slice(0, 6000);
}
```

**Highlighting:**

```javascript
function highlightPhrases(phrases) {
  // Walk text nodes in document.body
  // For each text node, check if it contains any phrase
  // If match, split the text node and wrap match in <mark style="background:yellow">
  // Accumulate match count
}
```

**Message handlers:**

| Action | Behavior |
|---|---|
| `getPageText` | Returns `{text: pageText}` |
| `highlightTopic` | Calls NIM (via background) for phrase list → calls `highlightPhrases()` → returns `{count: N}` |
| `clearHighlights` | Removes all `<mark>` elements injected by this extension |

### 5.4 Options Page (`options.html` / `options.js`)

Simple form:
- API Key (password input)
- Model name (text input, placeholder: `meta/llama-3.1-8b-instruct`)
- Save button
- On save → `chrome.storage.sync.set({nimApiKey, nimModel})` → show "Saved!"

---

## 6. Data Flow (End to End)

```
User click "Extract Topics"
  │
  ▼
popup.js ──send getPageText──► content.js
  │                              │
  │                          return pageText
  │◄─────────────────────────────
  │
  │──send nimCall──► background.js
  │                    │
  │              POST api.nvidia.com/v1/chat/completions
  │                    │
  │◄──topics[]─────────
  │
  ▼
Popup renders topic list

User selects topic, clicks "Highlight Selected"
  │
  ▼
popup.js ──send highlightTopic──► content.js
  │                                │
  │                          ──nimCall──► background.js
  │                             │              │
  │                             │         POST NIM API
  │                             │              │
  │                             │◄──phrases[]──
  │                             │
  │                        walk DOM, wrap matches in <mark>
  │                                │
  │◄──{count: N}──────────────────
  │
  ▼
Popup shows "N phrases highlighted"
```

---

## 7. Error Handling

| Scenario | Behavior |
|---|---|
| No API key saved | Show "Please set API key in options" with link to options page |
| NIM API returns 401 | Show "Invalid API key" |
| NIM API returns 429 | Show "Rate limited — wait and retry" |
| NIM API timeout | Show "Request timed out" |
| JSON parse failure | Show "Unexpected response format" + raw response in console |
| Page has no text | Show "Page appears to have no readable text" |

---

## 8. File Structure

```
keypoint-highlight/
├── manifest.json
├── background.js
├── content.js
├── popup.html
├── popup.js
├── popup.css
├── options.html
├── options.js
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── plan/
    ├── req.txt
    ├── spec.md
    └── plan.md
```

---

## 9. Constraints & Notes

- **MV3 only** — no `eval()`, no remote code, no `XMLHttpRequest` (use `fetch`).
- **API key never leaves the extension** — only stored in `chrome.storage.sync`, only sent in `Authorization` header.
- **Page text truncated to 6000 chars** to keep token count reasonable for NIM free-tier models.
- **Highlighting uses `<mark style="background:yellow">`** — not CSS classes, so `clearHighlights` can simply querySelectorAll and remove them.
- **Single highlight at a time** — selecting a new topic replaces previous highlights.
