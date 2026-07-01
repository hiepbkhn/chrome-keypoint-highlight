let injectedMarks = [];

function getPageText() {
  const article = document.querySelector("article");
  const main = document.querySelector("main");
  const el = article || main || document.body;
  return el.innerText.slice(0, 6000);
}

function clearHighlights() {
  for (const m of injectedMarks) {
    const parent = m.parentNode;
    if (parent) {
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    }
  }
  injectedMarks = [];
}

function highlightPhrases(phrases) {
  clearHighlights();
  const lowerPhrases = phrases.map(p => p.toLowerCase());
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
  const nodesToProcess = [];
  while (walker.nextNode()) nodesToProcess.push(walker.currentNode);

  for (const node of nodesToProcess) {
    const text = node.textContent;
    const lower = text.toLowerCase();
    let bestIdx = -1;
    let bestPhrase = "";
    for (let i = 0; i < lowerPhrases.length; i++) {
      const idx = lower.indexOf(lowerPhrases[i]);
      if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
        bestIdx = idx;
        bestPhrase = phrases[i];
      }
    }
    if (bestIdx === -1) continue;

    const before = text.slice(0, bestIdx);
    const match = text.slice(bestIdx, bestIdx + bestPhrase.length);
    const after = text.slice(bestIdx + bestPhrase.length);

    const frag = document.createDocumentFragment();
    if (before) frag.appendChild(document.createTextNode(before));
    const mark = document.createElement("mark");
    mark.style.background = "yellow";
    mark.textContent = match;
    frag.appendChild(mark);
    if (after) frag.appendChild(document.createTextNode(after));

    node.parentNode.replaceChild(frag, node);
    injectedMarks.push(mark);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case "getPageText":
      sendResponse({ ok: true, text: getPageText() });
      break;
    case "highlightTopic":
      highlightPhrases(message.phrases);
      sendResponse({ ok: true, count: injectedMarks.length });
      break;
    case "clearHighlights":
      clearHighlights();
      sendResponse({ ok: true });
      break;
  }
});
