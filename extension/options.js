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

const $ = (id) => document.getElementById(id);

const ICON_OK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
const ICON_BAD =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9" stroke-width="2"/><path d="M12 8v5"/><path d="M12 16.5h.01"/></svg>';

function sendNative(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendNativeMessage(HOST_NAME, msg, (resp) => {
      if (chrome.runtime.lastError) resolve(null);
      else resolve(resp);
    });
  });
}

let saveTimer = null;
function save() {
  const stayDomains = $("stay")
    .value.split("\n")
    // Normalize pasted URLs down to bare hostnames so entries always match.
    .map((s) =>
      s
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^\./, "")
        .split("/")[0]
    )
    .filter(Boolean);
  const update = { enabled: $("enabled").checked, stayDomains };
  // Never overwrite the saved profile while the helper is unreachable or
  // nothing real is selected; the dropdown is empty in those states.
  const sel = $("profile");
  if (!sel.disabled && sel.value) update.targetProfile = sel.value;
  chrome.storage.sync.set(
    update,
    () => {
      $("saved").classList.add("show");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => $("saved").classList.remove("show"), 1500);
    }
  );
}

async function init() {
  const settings = await chrome.storage.sync.get(DEFAULTS);
  $("enabled").checked = settings.enabled;
  $("stay").value = settings.stayDomains.join("\n");

  // Attach these before any native round-trip so early edits aren't lost.
  $("enabled").addEventListener("change", save);
  $("stay").addEventListener("input", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 600);
  });

  const statusEl = $("helper-status");
  const ping = await sendNative({ cmd: "ping" });
  if (!ping || !ping.ok) {
    statusEl.className = "status bad";
    statusEl.innerHTML = ICON_BAD + "<span>Helper not found</span>";
    $("helper-hint").hidden = false;
  } else {
    statusEl.className = "status ok";
    statusEl.innerHTML =
      ICON_OK + `<span>Helper connected (v${ping.version})</span>`;
  }

  const sel = $("profile");
  sel.innerHTML = "";
  const resp = ping && ping.ok ? await sendNative({ cmd: "profiles" }) : null;
  if (resp && resp.ok && resp.profiles?.length) {
    const placeholder = new Option("Choose a profile…", "");
    placeholder.disabled = true;
    sel.add(placeholder);
    for (const p of resp.profiles) {
      const label = p.email ? `${p.name} (${p.email})` : p.name;
      sel.add(new Option(label, p.dir));
    }
    sel.value = settings.targetProfile || "";
    if (sel.selectedIndex === -1) sel.value = "";
  } else {
    sel.add(new Option("Unavailable until the helper is installed", ""));
    sel.disabled = true;
  }

  $("profile").addEventListener("change", save);
}

init();
