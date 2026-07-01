# Keypoint Highlight — Development Plan

## Priority Legend

| Priority | Meaning |
|---|---|
| P0 | Must-have for MVP |
| P1 | Important, nice-to-have |
| P2 | Polish / future |

---

## Phase 1 — Project Scaffold (P0)

| # | Task | Files | Verify |
|---|---|---|---|
| 1.1 | Create `manifest.json` (MV3) with permissions, host_permissions, popup, background, content_script, options_page | `manifest.json` | `chrome://extensions` loads without errors |
| 1.2 | Create `icons/` with placeholder PNGs (16/48/128) | `icons/icon16.png`, `icon48.png`, `icon128.png` | Visible in toolbar |

---

## Phase 2 — NIM API Layer (P0)

| # | Task | Files | Verify |
|---|---|---|---|
| 2.1 | Implement `background.js` — read API key + model from `chrome.storage.sync`, call `POST api.nvidia.com/v1/chat/completions`, return response | `background.js` | Console log a test call from popup devtools |
| 2.2 | Implement `options.html` + `options.js` — form for API key (password) + model name (text), save to `chrome.storage.sync` | `options.html`, `options.js` | Data persists after page reload |

---

## Phase 3 — Content Script (P0)

| # | Task | Files | Verify |
|---|---|---|---|
| 3.1 | Implement `getPageText()` — extract `innerText` from article→main→body (6000 char max) | `content.js` | Message `getPageText` returns page text |
| 3.2 | Implement `highlightPhrases(phrases)` — walk text nodes, split on phrase matches, wrap in `<mark style="background:yellow">` | `content.js` | Manual test: inject array of known phrases |
| 3.3 | Implement `clearHighlights()` — remove all injected `<mark>` elements | `content.js` | Highlights disappear |
| 3.4 | Wire message handler for `getPageText`, `highlightTopic`, `clearHighlights` | `content.js` | All three paths work from popup devtools |

---

## Phase 4 — Popup UI (P0)

| # | Task | Files | Verify |
|---|---|---|---|
| 4.1 | Build `popup.html` layout — API key input, model input, Extract button, topic radio list, Highlight/Clear buttons, status bar | `popup.html`, `popup.css` | Layout matches spec |
| 4.2 | Implement `popup.js` flow — load config → Extract Topics → display topics → Highlight Selected → status updates | `popup.js` | End-to-end happy path works on a real page |

---

## Phase 5 — Integration & Error Handling (P1)

| # | Task | Files | Verify |
|---|---|---|---|
| 5.1 | Handle missing config — disable Extract button, show message | `popup.js` | Works when storage is empty |
| 5.2 | Handle NIM API errors — 401, 429, timeout, bad JSON | `popup.js`, `background.js` | Meaningful error shown in popup |
| 5.3 | Show loading spinners during API calls | `popup.html`, `popup.css` | Spinner visible |
| 5.4 | Truncate page text to 6000 chars before sending | `content.js` | No truncation-related crashes |

---

## Phase 6 — Polish (P2)

| # | Task | Notes |
|---|---|---|
| 6.1 | Add proper icons (not placeholders) | Design or find free icons |
| 6.2 | Test on diverse page types (article, blog, docs, SPA) | Check text extraction quality |
| 6.3 | Keyboard accessibility for popup | Tab-index, Enter to select topic |
| 6.4 | Handle dynamic/SPA content (MutationObserver) | Re-extract if DOM changes significantly |
| 6.5 | Package and document for distribution | README, store listing |

---

## Estimated Effort

| Phase | Tasks | Est. Time |
|---|---|---|
| Phase 1 — Scaffold | 2 | 15 min |
| Phase 2 — NIM API | 2 | 30 min |
| Phase 3 — Content Script | 4 | 45 min |
| Phase 4 — Popup UI | 2 | 45 min |
| Phase 5 — Error Handling | 4 | 30 min |
| Phase 6 — Polish | 5 | 1 hr |
| **Total** | **19** | **~3.5 hrs** |

---

## Build & Test Commands

```bash
# No build step — plain JS extension.
# Load unpacked from chrome://extensions:

1. Open chrome://extensions
2. Enable Developer mode
3. Click "Load unpacked"
4. Select the keypoint-highlight/ directory

# Debugging:
- Popup: right-click popup → Inspect
- Background: chrome://extensions → service worker link
- Content: open page → DevTools → Console
```

---

## Dependencies

| Dependency | Why | Notes |
|---|---|---|
| Nvidia NIM API key | LLM inference | User provides; stored in chrome.storage.sync |
| Nvidia NIM model | LLM model name | User configurable; defaults to `meta/llama-3.1-8b-instruct` |
| No external JS libs | MV3 CSP restrictions | Vanilla JS only |
