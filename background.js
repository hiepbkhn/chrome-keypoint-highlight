const NIM_API_BASE = "https://integrate.api.nvidia.com/v1/chat/completions";

async function callNim(messages, model, signal) {
  const { nimApiKey } = await chrome.storage.sync.get("nimApiKey");
  if (!nimApiKey) {
    throw new Error("NIM API key not set. Configure it in extension options.");
  }
  const resp = await fetch(NIM_API_BASE, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${nimApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model || "openai/gpt-oss-20b",
      messages,
      temperature: 0.3,
      max_tokens: 1024,
    }),
    signal,
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    if (resp.status === 401) throw new Error("Invalid API key (401)");
    if (resp.status === 429) throw new Error("Rate limited by NIM API (429) — wait and retry");
    throw new Error(`NIM API error ${resp.status}: ${text.slice(0, 200)}`);
  }
  return resp.json();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "nimCall") {
    callNim(message.messages, message.model)
      .then(result => sendResponse({ ok: true, data: result }))
      .catch(err => sendResponse({ ok: false, error: err.message }));
    return true;
  }
  if (message.action === "getConfig") {
    chrome.storage.sync.get(["nimApiKey", "nimModel"]).then(cfg => {
      sendResponse({ ok: true, data: cfg });
    });
    return true;
  }
});
