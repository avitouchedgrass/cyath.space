const appChannel = "cyath-live-tab-app";
const extensionChannel = "cyath-live-tab-extension";
let port;
let activeSession;

window.addEventListener("message", ({ data, origin, source }) => {
  if (source !== window || origin !== location.origin || data?.channel !== appChannel) return;
  const { type, session } = data;
  if (typeof session !== "string" || !/^[a-f0-9-]{36}$/.test(session)) return;
  if (type === "arm") {
    port?.disconnect();
    const connection = chrome.runtime.connect({ name: "cyath-live-tab" });
    port = connection;
    activeSession = session;
    connection.onMessage.addListener((message) => {
      if (port !== connection) return;
      window.postMessage({ ...message, session, channel: extensionChannel }, location.origin);
    });
    connection.onDisconnect.addListener(() => {
      if (port !== connection) return;
      port = undefined;
      activeSession = undefined;
      window.postMessage({ type: "ended", session, channel: extensionChannel }, location.origin);
    });
    connection.postMessage({ type, target: data.target });
  } else if (session === activeSession && ["inspect", "positions", "ping", "stop"].includes(type)) {
    port?.postMessage(data);
  }
});
