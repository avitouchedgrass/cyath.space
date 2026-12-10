import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function event() {
  const listeners = [];
  return {
    addListener(listener) { listeners.push(listener); },
    async fire(...args) { await Promise.all(listeners.map((listener) => listener(...args))); },
  };
}

const background = readFileSync(new URL("../extensions/cyath-tab-capture/background.js", import.meta.url), "utf8");

test("capture requires a review and the matching source tab, and pins follow source layout", async () => {
  const onConnect = event();
  const onClicked = event();
  const onUpdated = event();
  const sourceTab = { id: 20, windowId: 1, url: "https://www.google.com/" };
  const requests = [];
  const replies = [];
  let bounds = { left: 200, top: 150, width: 100, height: 50 };
  const element = {
    id: "search",
    tagName: "INPUT",
    getClientRects: () => [bounds],
    getBoundingClientRect: () => bounds,
  };
  const context = vm.createContext({
    Date, URL, CSS: { escape: (value) => value },
    window: { innerWidth: 1000, innerHeight: 800, scrollX: 0, scrollY: 0 },
    document: {
      documentElement: { scrollWidth: 1000, scrollHeight: 1600 },
      elementFromPoint: () => element,
      querySelector: (selector) => selector === "#search" ? element : null,
      querySelectorAll: () => [element],
    },
    chrome: {
      runtime: { onConnect },
      action: { onClicked },
      tabs: { get: async () => sourceTab, onUpdated, onRemoved: event() },
      tabCapture: { getMediaStreamId: async (ids) => { requests.push(ids); return "test-stream"; } },
      scripting: { executeScript: async ({ func, args }) => [{ result: func(...args) }] },
    },
  });
  vm.runInContext(background, context);
  const port = {
    name: "cyath-live-tab",
    sender: { frameId: 0, url: "https://cyath.space/r/test-review", tab: { id: 10, windowId: 1 } },
    onDisconnect: event(),
    onMessage: event(),
    postMessage: (message) => replies.push(JSON.parse(JSON.stringify(message))),
  };

  await onClicked.fire(sourceTab);
  assert.equal(requests.length, 0);
  await onConnect.fire(port);
  await port.onMessage.fire({ type: "arm", target: "https://google.com/" });
  await onClicked.fire({ ...sourceTab, url: "https://example.com/" });
  assert.equal(requests.length, 0);
  assert.equal(replies.at(-1).type, "wrong-source");
  await onClicked.fire(sourceTab);
  assert.equal(requests[0].targetTabId, 20);
  assert.equal(requests[0].consumerTabId, 10);
  assert.equal(replies.at(-1).streamId, "test-stream");

  await port.onMessage.fire({ type: "inspect", point: { x: 0.25, y: 175 / 800 } });
  const { domAnchor } = replies.at(-1).result;
  assert.equal(domAnchor.selector, "#search");
  assert.equal(domAnchor.elementOffsetXPercent, 50);
  assert.equal(domAnchor.elementOffsetYPercent, 50);
  bounds = { ...bounds, left: 350, top: 175 };
  await port.onMessage.fire({
    type: "positions",
    anchors: [{ id: "pin", selector: domAnchor.selector, x: 50, y: 50 }],
  });
  assert.deepEqual(replies.at(-1).result, [{ id: "pin", xPercent: 40, yPercent: 25 }]);

  await onUpdated.fire(sourceTab.id, { status: "loading" });
  assert.equal(replies.at(-1).type, "ended");
  const replyCount = replies.length;
  await port.onMessage.fire({ type: "inspect", point: { x: 0.25, y: 0.25 } });
  assert.equal(replies.length, replyCount);
});
