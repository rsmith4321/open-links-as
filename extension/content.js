// Open Links As… — Gmail click interceptor.
//
// Catches clicks on external links inside Gmail BEFORE the browser opens a
// tab for them, so rerouting is instant with no window flash. Links this
// script misses are still handled by the background fallback.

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

let settings = DEFAULTS;
function refresh() {
  chrome.storage.sync.get(DEFAULTS).then((s) => (settings = s));
}
refresh();
chrome.storage.onChanged.addListener((_, area) => {
  if (area === "sync") refresh();
});

// Returns the reroutable destination URL, or null if the link stays here.
function externalTarget(href) {
  let u;
  try {
    u = new URL(href, location.href);
  } catch {
    return null;
  }
  // Unwrap Google's redirector so the real destination decides the routing.
  if (
    (u.hostname === "www.google.com" || u.hostname === "google.com") &&
    u.pathname === "/url"
  ) {
    const q = u.searchParams.get("q") || u.searchParams.get("url");
    if (q) {
      try {
        u = new URL(q);
      } catch {
        return null;
      }
    }
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const h = u.hostname.toLowerCase();
  const stays = settings.stayDomains.some(
    (d) => h === d || h.endsWith("." + d)
  );
  return stays ? null : u.href;
}

function intercept(e) {
  if (!settings.enabled || !settings.targetProfile) return;
  const a = e.target instanceof Element && e.target.closest("a[href]");
  if (!a) return;
  // Links inside a compose draft get clicked to edit them, not follow them.
  if (a.isContentEditable) return;
  const target = externalTarget(a.href);
  if (!target) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  chrome.runtime.sendMessage({ cmd: "open", url: target });
}

// Capture phase so we run before Gmail's own click handlers.
document.addEventListener("click", intercept, true);
// Middle-click fires auxclick; reroute those too.
document.addEventListener(
  "auxclick",
  (e) => {
    if (e.button === 1) intercept(e);
  },
  true
);
