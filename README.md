# Keypoint Highlight

A Chrome extension that uses [Nvidia NIM](https://www.nvidia.com/en-us/ai/) LLMs to extract key topics from any web page and highlight related phrases.

## How It Works

1. **Configure** — enter your Nvidia NIM API key and preferred model in the options page.
2. **Extract** — click the extension and hit "Extract Topics". The page text is sent to the NIM API, which returns 3–7 key topics.
3. **Highlight** — select a topic and click "Highlight Selected". The extension calls NIM again to find relevant phrases, then highlights them yellow on the page.

## Setup

1. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select this folder.
2. Right-click the extension icon → **Options** to enter your NIM API key and model (e.g. `meta/llama-3.1-8b-instruct`).
3. Navigate to any page, click the toolbar icon, and extract topics.

## Files

| File | Role |
|---|---|
| `manifest.json` | Extension manifest (MV3) |
| `background.js` | Service worker — proxies NIM API calls |
| `content.js` | Extracts page text, highlights DOM phrases |
| `popup.html` / `.js` / `.css` | Popup UI |
| `options.html` / `.js` | Settings page for API key + model |

## Tech

- Manifest V3, vanilla JS, no dependencies
- Nvidia NIM OpenAI-compatible chat completions API
- `chrome.storage.sync` for config persistence
