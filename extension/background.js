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

// Tabs already dispatched, so a slow tab-close doesn't double-send.
const handled = new Set();

function reopenElsewhere(tabId, url, profile) {
  if (handled.has(tabId)) return;
  handled.add(tabId);
  setTimeout(() => handled.delete(tabId), 5000);

  chrome.runtime.sendNativeMessage(
    HOST_NAME,
    { cmd: "open", url, profile },
    (resp) => {
      if (chrome.runtime.lastError || !resp || !resp.ok) {
        // Helper missing or failed: leave the tab alone so the link still works.
        console.error(
          "Open Links As: helper error:",
          chrome.runtime.lastError?.message || resp?.error
        );
        handled.delete(tabId);
        return;
      }
      chrome.tabs.remove(tabId, () => void chrome.runtime.lastError);
    }
  );
}

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  const url = changeInfo.url || (changeInfo.status === "loading" && tab.url);
  if (!url || !/^https?:/i.test(url)) return;
  const s = await getSettings();
  if (!s.enabled || !s.targetProfile) return;
  if (staysHere(url, s.stayDomains)) return;
  reopenElsewhere(tabId, url, s.targetProfile);
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    const s = await getSettings();
    if (!s.targetProfile) chrome.runtime.openOptionsPage();
  }
});
