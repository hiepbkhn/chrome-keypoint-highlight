const $ = (id) => document.getElementById(id);

const apiKeyInput = $("apiKey");
const modelInput = $("model");
const extractBtn = $("extractBtn");
const topicsSection = $("topicsSection");
const topicList = $("topicList");
const highlightBtn = $("highlightBtn");
const clearBtn = $("clearBtn");
const statusBar = $("statusBar");

let topics = [];
let currentTabId = null;

async function init() {
  const cfg = await chrome.storage.sync.get(["nimApiKey", "nimModel"]);
  if (cfg.nimApiKey) apiKeyInput.value = cfg.nimApiKey;
  if (cfg.nimModel) modelInput.value = cfg.nimModel;
  [apiKeyInput, modelInput].forEach(el =>
    el.addEventListener("input", updateExtractButton)
  );
  updateExtractButton();

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length > 0) currentTabId = tabs[0].id;

  extractBtn.addEventListener("click", onExtract);
  highlightBtn.addEventListener("click", onHighlight);
  clearBtn.addEventListener("click", onClear);
}

function updateExtractButton() {
  extractBtn.disabled = !apiKeyInput.value.trim() || !modelInput.value.trim();
}

async function sendToContent(action, payload = {}) {
  if (!currentTabId) throw new Error("No active tab");
  const result = await chrome.tabs.sendMessage(currentTabId, { action, ...payload });
  if (!result || !result.ok) throw new Error(result?.error || "No response from page");
  return result;
}

function setStatus(msg, type) {
  statusBar.textContent = msg;
  statusBar.className = type || "";
}

async function onExtract() {
  setStatus("", "");

  const key = apiKeyInput.value.trim();
  const model = modelInput.value.trim() || "meta/llama-3.1-8b-instruct";
  await chrome.storage.sync.set({ nimApiKey: key, nimModel: model });

  try {
    setStatus("Extracting page text...", "loading");
    const { text } = await sendToContent("getPageText");
    if (!text || text.length < 10) {
      setStatus("Page has no readable text", "error");
      return;
    }

    setStatus("Calling NIM API...", "loading");
    const result = await chrome.runtime.sendMessage({
      action: "nimCall",
      messages: [
        {
          role: "system",
          content:
            "Extract 3-7 key topics from the text below. Return ONLY a JSON array of strings, no other text. Example: [\"Topic 1\", \"Topic 2\"]",
        },
        { role: "user", content: text },
      ],
      model,
    });
    if (!result.ok) {
      setStatus(result.error, "error");
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(result.data.choices[0].message.content);
    } catch {
      setStatus("Unexpected response format from NIM", "error");
      return;
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      setStatus("No topics extracted", "error");
      return;
    }

    topics = parsed;
    renderTopics();
    setStatus(`Found ${topics.length} topics`, "success");
  } catch (err) {
    if (err.message.includes("Could not establish connection")) {
      setStatus("Cannot reach page — reload and try again", "error");
    } else {
      setStatus(err.message, "error");
    }
  }
}

function renderTopics() {
  topicList.innerHTML = "";
  topics.forEach((t, i) => {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "topic";
    radio.value = t;
    radio.addEventListener("change", () => {
      highlightBtn.disabled = false;
    });
    if (i === 0) radio.checked = true;
    label.appendChild(radio);
    label.appendChild(document.createTextNode(t));
    topicList.appendChild(label);
  });
  topicsSection.classList.remove("hidden");
  highlightBtn.disabled = false;
}

async function onHighlight() {
  const selected = document.querySelector('input[name="topic"]:checked');
  if (!selected) return;
  const topic = selected.value;
  setStatus("", "");

  try {
    setStatus("Finding phrases...", "loading");
    const { text } = await sendToContent("getPageText");

    const result = await chrome.runtime.sendMessage({
      action: "nimCall",
      messages: [
        {
          role: "system",
          content: `Given the following text, find all phrases that relate to the topic "${topic}". Return ONLY a JSON array of the exact string matches from the text, no other text. Example: ["phrase 1", "phrase 2"]`,
        },
        { role: "user", content: text },
      ],
      model: modelInput.value.trim() || "meta/llama-3.1-8b-instruct",
    });
    if (!result.ok) {
      setStatus(result.error, "error");
      return;
    }

    let phrases;
    try {
      phrases = JSON.parse(result.data.choices[0].message.content);
    } catch {
      setStatus("Unexpected response format from NIM", "error");
      return;
    }
    if (!Array.isArray(phrases) || phrases.length === 0) {
      setStatus("No matching phrases found", "error");
      return;
    }

    const { count } = await sendToContent("highlightTopic", { phrases });
    setStatus(`Done — ${count} phrase${count !== 1 ? "s" : ""} highlighted`, "success");
  } catch (err) {
    setStatus(err.message, "error");
  }
}

async function onClear() {
  try {
    await sendToContent("clearHighlights");
    setStatus("Highlights cleared", "success");
  } catch (err) {
    setStatus(err.message, "error");
  }
}

document.addEventListener("DOMContentLoaded", init);
