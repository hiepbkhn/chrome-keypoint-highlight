const apiKeyInput = document.getElementById("apiKey");
const modelInput = document.getElementById("model");
const saveBtn = document.getElementById("save");
const statusEl = document.getElementById("status");

chrome.storage.sync.get(["nimApiKey", "nimModel"]).then((cfg) => {
  if (cfg.nimApiKey) apiKeyInput.value = cfg.nimApiKey;
  if (cfg.nimModel) modelInput.value = cfg.nimModel;
});

saveBtn.addEventListener("click", async () => {
  const key = apiKeyInput.value.trim();
  const model = modelInput.value.trim();
  if (!key) {
    showStatus("API key is required", "error");
    return;
  }
  await chrome.storage.sync.set({
    nimApiKey: key,
    nimModel: model || "openai/gpt-oss-20b",
  });
  showStatus("Saved!", "success");
});

function showStatus(msg, type) {
  statusEl.textContent = msg;
  statusEl.className = type;
  setTimeout(() => { statusEl.textContent = ""; statusEl.className = ""; }, 2500);
}
