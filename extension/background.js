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
    // Don't cache a rejection forever; retry on the next event.
    settingsPromise.catch(() => {
      settingsPromise = null;
    });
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

// One physical click can reach us twice (content-script fast path AND a tab
// that opened anyway), so dedup sends by URL over a short window.
const recentUrls = new Map(); // url -> timestamp
function shouldSend(url) {
  const now = Date.now();
  for (const [u, t] of recentUrls) if (now - t > 2000) recentUrls.delete(u);
  if (recentUrls.has(url)) return false;
  recentUrls.set(url, now);
  return true;
}

// URLs deliberately reopened in THIS profile after a helper failure; the tab
// listeners must leave them alone or we'd loop close/reopen forever.
const restoring = new Set();
function restoreHere(url) {
  restoring.add(url);
  setTimeout(() => restoring.delete(url), 5000);
  chrome.tabs.create({ url });
}

function sendToHelper(url, profile) {
  if (!shouldSend(url)) return;
  chrome.runtime.sendNativeMessage(
    HOST_NAME,
    { cmd: "open", url, profile },
    (resp) => {
      if (chrome.runtime.lastError || !resp || !resp.ok) {
        console.error(
          "Open Links As: helper error:",
          chrome.runtime.lastError?.message || resp?.error
        );
        restoreHere(url); // don't lose the click
      }
    }
  );
}

// Fast path: the content script caught the click before a tab ever opened.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.cmd !== "open" || !/^https?:/i.test(msg.url || "")) return;
  getSettings().then((s) => {
    if (!s.enabled || !s.targetProfile) return;
    sendToHelper(msg.url, s.targetProfile);
  });
});

// Fallback: a tab opened anyway (link outside Gmail, JS-opened window, etc).
// Close it immediately to keep the flash short; restore it if the helper fails.
const handled = new Set();
// Tabs that finished loading a page here keep their history: reroute via
// goBack instead of destroying the tab.
const committed = new Map(); // tabId -> last completed url

function rerouteTab(tabId, url, profile) {
  if (handled.has(tabId)) return;
  handled.add(tabId);
  setTimeout(() => handled.delete(tabId), 5000);

  if (committed.has(tabId)) {
    chrome.tabs.goBack(tabId, () => {
      if (chrome.runtime.lastError)
        chrome.tabs.remove(tabId, () => void chrome.runtime.lastError);
    });
  } else {
    chrome.tabs.remove(tabId, () => void chrome.runtime.lastError);
  }
  sendToHelper(url, profile);
}

async function maybeReroute(tabId, url) {
  if (!url || !/^https?:/i.test(url)) return;
  if (restoring.has(url)) return;
  const s = await getSettings();
  if (!s.enabled || !s.targetProfile) return;
  if (staysHere(url, s.stayDomains)) return;

  // Leave popup windows alone: OAuth/authorization flows opened by Google
  // surfaces depend on window.opener and this profile's cookies.
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return;
  const win = await chrome.windows.get(tab.windowId).catch(() => null);
  if (win && win.type !== "normal") return;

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
  if (changeInfo.status === "complete" && /^https?:/i.test(tab.url || "")) {
    committed.set(tabId, tab.url);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  committed.delete(tabId);
  handled.delete(tabId);
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    const s = await getSettings();
    if (!s.targetProfile) chrome.runtime.openOptionsPage();
  }
});
