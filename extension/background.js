// Open Links As… — background service worker.
//
// Install this extension ONLY in the profile you want links routed AWAY from
// (e.g. a work profile you keep signed in to Gmail). Any navigation to a URL
// outside the "stays here" domain list is handed to the native helper, which
// reopens it in the profile you chose in Options, and the original tab closes.

const HOST_NAME = "com.rsmith4321.open_links_as";

const DEFAULT_STAY_DOMAINS = [
  "google.com",
  "gstatic.com",
  "googleusercontent.com",
  "accounts.youtube.com",
];

const DEFAULTS = {
  enabled: true,
  targetProfile: "",
  stayDomains: DEFAULT_STAY_DOMAINS,
};

let settingsPromise = null;
function getSettings() {
  if (!settingsPromise) {
    settingsPromise = chrome.storage.sync.get(DEFAULTS);
  }
  return settingsPromise;
}
chrome.storage.onChanged.addListener(() => {
  settingsPromise = null;
});

function staysHere(urlStr, stayDomains) {
  let u;
  try {
    u = new URL(urlStr);
  } catch {
    return true;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return true;
  const h = u.hostname.toLowerCase();
  return stayDomains.some((d) => h === d || h.endsWith("." + d));
}

function sendToHelper(url, profile, onFail) {
  chrome.runtime.sendNativeMessage(
    HOST_NAME,
    { cmd: "open", url, profile },
    (resp) => {
      if (chrome.runtime.lastError || !resp || !resp.ok) {
        console.error(
          "Open Links As: helper error:",
          chrome.runtime.lastError?.message || resp?.error
        );
        onFail();
      }
    }
  );
}

// Fast path: the content script caught the click before a tab ever opened.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.cmd !== "open" || !/^https?:/i.test(msg.url || "")) return;
  getSettings().then((s) => {
    if (!s.enabled || !s.targetProfile) return;
    // On helper failure, open the link here so the click isn't lost.
    sendToHelper(msg.url, s.targetProfile, () =>
      chrome.tabs.create({ url: msg.url })
    );
  });
});

// Fallback: a tab opened anyway (link outside Gmail, JS-opened window, etc).
// Close it immediately to keep the flash short; restore it if the helper fails.
const handled = new Set();

function rerouteTab(tabId, url, profile) {
  if (handled.has(tabId)) return;
  handled.add(tabId);
  setTimeout(() => handled.delete(tabId), 5000);

  chrome.tabs.remove(tabId, () => void chrome.runtime.lastError);
  sendToHelper(url, profile, () => chrome.tabs.create({ url }));
}

async function maybeReroute(tabId, url) {
  if (!url || !/^https?:/i.test(url)) return;
  const s = await getSettings();
  if (!s.enabled || !s.targetProfile) return;
  if (staysHere(url, s.stayDomains)) return;
  rerouteTab(tabId, url, s.targetProfile);
}

// New tabs usually carry their destination as pendingUrl at creation,
// the earliest moment we can see and close them.
chrome.tabs.onCreated.addListener((tab) => {
  maybeReroute(tab.id, tab.pendingUrl || tab.url);
});

// Covers tabs created blank that navigate afterwards, and in-tab navigations.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const url = changeInfo.url || (changeInfo.status === "loading" && tab.url);
  maybeReroute(tabId, url);
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    const s = await getSettings();
    if (!s.targetProfile) chrome.runtime.openOptionsPage();
  }
});
