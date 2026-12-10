const waiting = new Map();
const sharing = new Map();
const armDuration = 120_000;

function pageKey(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.hostname === "cyath.space" || url.hostname.endsWith(".workers.dev")) return null;
    return url.hostname.replace(/^www\./, "") + url.pathname + url.search;
  } catch {
    return null;
  }
}

function inspectPage(kind, input) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const documentWidth = Math.max(width, document.documentElement.scrollWidth);
  const documentHeight = Math.max(height, document.documentElement.scrollHeight);
  const fraction = (value) => Math.max(0, Math.min(1, value));

  if (kind === "positions") {
    return input.flatMap(({ id, selector, x, y }) => {
      let element;
      try { element = document.querySelector(selector); } catch { return []; }
      if (!element || !element.getClientRects().length) return [];
      const bounds = element.getBoundingClientRect();
      const xPercent = (bounds.left + bounds.width * fraction(x / 100)) / width * 100;
      const yPercent = (bounds.top + bounds.height * fraction(y / 100)) / height * 100;
      return xPercent >= 0 && xPercent <= 100 && yPercent >= 0 && yPercent <= 100
        ? [{ id, xPercent, yPercent }]
        : [];
    });
  }

  const x = Math.min(width - 1, fraction(input.x) * width);
  const y = Math.min(height - 1, fraction(input.y) * height);
  const element = document.elementFromPoint(x, y);
  if (!element || element === document.documentElement || element === document.body) return null;

  const selectorParts = [];
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.id && document.querySelectorAll("#" + CSS.escape(ancestor.id)).length === 1) {
      selectorParts.unshift("#" + CSS.escape(ancestor.id));
      break;
    }
    let sameTagIndex = 1;
    for (let sibling = ancestor.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.localName === ancestor.localName) sameTagIndex++;
    }
    selectorParts.unshift(CSS.escape(ancestor.localName) + ":nth-of-type(" + sameTagIndex + ")");
  }
  const selector = selectorParts.join(" > ");
  if (selector.length > 1000) return null;
  const bounds = element.getBoundingClientRect();
  const docX = x + window.scrollX;
  const docY = y + window.scrollY;
  return {
    xPercent: fraction(docX / documentWidth) * 100,
    yPercent: fraction(docY / documentHeight) * 100,
    viewportWidth: width,
    viewportHeight: height,
    scrollDepth: fraction(window.scrollY / Math.max(1, documentHeight - height)) * 100,
    domAnchor: {
      selector,
      tagName: element.tagName,
      docX: Math.round(docX),
      docY: Math.round(docY),
      elementOffsetXPercent: bounds.width ? fraction((x - bounds.left) / bounds.width) * 100 : 50,
      elementOffsetYPercent: bounds.height ? fraction((y - bounds.top) / bounds.height) * 100 : 50,
    },
  };
}

function end(port) {
  const capture = sharing.get(port);
  sharing.delete(port);
  if (capture) {
    try { port.postMessage({ type: "ended" }); } catch {}
  }
}

chrome.runtime.onConnect.addListener((port) => {
  const sender = port.sender;
  if (port.name !== "cyath-live-tab" || sender?.frameId !== 0 ||
      !/^https:\/\/cyath\.space\/r\/[\w-]+(?:[?#]|$)/.test(sender.url ?? "") ||
      !Number.isInteger(sender.tab?.id)) {
    port.disconnect();
    return;
  }
  const windowId = sender.tab.windowId;
  const consumerTabId = sender.tab.id;

  port.onDisconnect.addListener(() => {
    if (waiting.get(windowId)?.port === port) waiting.delete(windowId);
    sharing.delete(port);
  });
  port.onMessage.addListener(async (message) => {
    if (message.type === "arm") {
      const key = pageKey(message.target);
      if (!key) {
        port.postMessage({ type: "error", message: "This page cannot be shared." });
        return;
      }
      const previous = waiting.get(windowId);
      if (previous) previous.port.postMessage({ type: "ended" });
      waiting.set(windowId, { port, key, consumerTabId, expires: Date.now() + armDuration });
      port.postMessage({ type: "armed" });
      return;
    }
    if (message.type === "stop") {
      if (waiting.get(windowId)?.port === port) waiting.delete(windowId);
      end(port);
      return;
    }
    if (message.type === "ping") {
      const request = waiting.get(windowId);
      if (request?.port === port && request.expires < Date.now()) {
        waiting.delete(windowId);
        port.postMessage({ type: "error", message: "The connection request expired. Reconnect, then click the extension on the source tab." });
      }
      return;
    }
    const capture = sharing.get(port);
    if (!capture || !["inspect", "positions"].includes(message.type)) return;
    const isInspect = message.type === "inspect";
    if ((!isInspect && capture.positionRequest) || (isInspect && capture.inspectRequest)) return;
    const point = message.point;
    if (isInspect && (!point || ![point.x, point.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1))) return;
    if (!isInspect && !Array.isArray(message.anchors)) return;
    const input = isInspect ? { x: point.x, y: point.y } : message.anchors.slice(0, 100)
      .filter((anchor) => anchor && typeof anchor === "object")
      .filter(({ id, selector, x, y }) => typeof id === "string" && id.length <= 100 &&
        typeof selector === "string" && selector.length <= 1000 && Number.isFinite(x) && Number.isFinite(y));

    const requestKey = isInspect ? "inspectRequest" : "positionRequest";
    capture[requestKey] = true;
    try {
      const tab = await chrome.tabs.get(capture.sourceTabId);
      if (pageKey(tab.url) !== capture.key) { end(port); return; }
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: capture.sourceTabId },
        func: inspectPage,
        args: [message.type, input],
      });
      if (sharing.get(port) === capture) {
        port.postMessage({ type: message.type, result, ...(isInspect && { point: input }) });
      }
    } catch {
      if (sharing.get(port) === capture) end(port);
    } finally {
      capture[requestKey] = false;
    }
  });
});

chrome.action.onClicked.addListener(async (tab) => {
  const request = waiting.get(tab.windowId);
  if (!request || request.expires < Date.now() || tab.id === request.consumerTabId) return;
  if (pageKey(tab.url) !== request.key) {
    request.port.postMessage({ type: "wrong-source" });
    return;
  }
  waiting.delete(tab.windowId);
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({
      targetTabId: tab.id,
      consumerTabId: request.consumerTabId,
    });
    sharing.set(request.port, { sourceTabId: tab.id, key: request.key });
    request.port.postMessage({ type: "stream", streamId });
  } catch {
    sharing.delete(request.port);
    try { request.port.postMessage({ type: "error", message: "Chrome could not share this tab. Try again from the review." }); } catch {}
  }
});

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status !== "loading" && !change.url) return;
  for (const [port, capture] of sharing) {
    if (capture.sourceTabId === tabId) end(port);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  for (const [port, capture] of sharing) {
    if (capture.sourceTabId === tabId) end(port);
  }
});
