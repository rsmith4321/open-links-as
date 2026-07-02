# Open Links As…

Keep a Chrome profile just for Gmail (or any web app) and have every outside link automatically open in your main profile.

**The problem:** you keep a separate Chrome profile signed in to a work or secondary Google account, maybe as a Gmail app window. Every link you click in an email opens in that profile, where you are not logged in to anything. So you right-click, choose "Open Link as [your other profile]", every single time.

**The fix:** install this extension in that secondary profile. The moment a link opens anything outside your allowed list (by default, Google's own sites), the tab closes and the link reopens in the profile you chose. Your Gmail window stays signed in to the account it should be, and links land where you actually live.

Chrome extensions cannot open other profiles on their own, so a tiny companion helper does that one job. That is the whole trick, and it is why no extension in the store did this before.

## Install

Two steps, about a minute:

1. **Extension:** install "Open Links As…" from the Chrome Web Store *(link coming after review)*, in the profile you want links routed **away from**.
2. **Helper app:**
   - **macOS:** paste in Terminal:
     ```sh
     curl -fsSL https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.sh | sh
     ```
   - **Windows:** paste in PowerShell:
     ```powershell
     irm https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.ps1 | iex
     ```

Then open the extension's Options page, confirm "Helper connected", and pick the profile links should open in. Done.

To uninstall the helper, run the same command with `--uninstall` (macOS) or `-Uninstall` (Windows), and remove the extension from Chrome.

## How it works

- The extension watches tabs in the profile it is installed in. Any http(s) navigation to a domain not on your "stays here" list is handed to the helper over Chrome's [native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) channel, and the original tab closes.
- The helper (a single small binary, written in Go) launches Chrome with `--profile-directory=<your choice>` for that URL. It also reads Chrome's local profile list so the Options page can show you a friendly profile picker.
- If the helper is missing or fails, links simply open normally. Nothing breaks.

## Privacy

Everything runs on your machine. No link, no browsing data, nothing, is ever sent anywhere. The helper accepts commands only from this extension (enforced by Chrome's native messaging allowlist) and only opens http/https URLs. Full policy: [privacy policy](https://rsmith4321.github.io/open-links-as/privacy.html).

## Building from source

```sh
cd host && go build .          # the helper
bash build.sh                  # everything: binaries + store zip into dist/
```

The extension in `extension/` is plain MV3 JavaScript, no build step. Load it unpacked from `chrome://extensions` if you want to run from source.

## License

MIT
