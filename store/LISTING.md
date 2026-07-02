# Chrome Web Store listing copy

## Name
Open Links As…

## Summary (132 chars max)
Keep a profile just for Gmail. Every outside link you click automatically opens in your main profile, no more right-clicking.

## Category
Workflow & Planning (alt: Tools)

## Description

Do you keep a separate Chrome profile signed in to a work or secondary Google account, maybe as a Gmail app window? Then you know the routine: every link you click opens in that profile, where you are not signed in to anything, so you right-click and choose "Open Link as..." for the profile you actually use. Every. Single. Time.

Open Links As… does that for you, automatically. (It requires a free open-source companion app on your computer, a one-minute install, explained below.)

Install it in the profile you want links routed AWAY from. From then on, any link that leaves your allowed sites (by default, Google's own) instantly reopens in the profile you choose, and the stray tab closes itself. Your Gmail window stays signed in to the right account. Links land where you actually live.

HOW IT WORKS

Chrome extensions cannot open a different profile by themselves, which is why this extension did not exist before. Open Links As… pairs with a tiny open-source helper app (a one-command install, takes about a minute) that does exactly one job: open a link in the profile you picked. Setup instructions appear right on the options page after install.

- Pick your target profile from a friendly dropdown, no typing profile names
- Choose which sites stay in the current profile (defaults cover Gmail, Drive, Docs and other Google sites)
- Toggle it off any time
- If the helper is not installed, links just open normally, nothing breaks

PRIVACY

Everything runs on your computer. No data is collected, logged or sent anywhere, ever. No accounts, no servers, no analytics. The helper only accepts commands from this extension and only opens http/https links. Full source code: github.com/rsmith4321/open-links-as

Requires the companion helper app (macOS or Windows, free, open source).

## Permission justifications (for the review form)

- **tabs**: The extension must see the URL a tab is navigating to in order to decide whether it belongs in this profile, and must close the tab after the link reopens in the user's chosen profile. This is the core, user-visible function of the extension.
- **nativeMessaging**: Chrome extensions cannot open a URL in a different Chrome profile. The extension sends the URL to a small companion app (open source, installed explicitly by the user) which launches the chosen profile. Without it the product cannot exist.
- **storage**: Saves the user's settings: on/off, chosen target profile, and their list of domains that stay in the current profile.
- **Host access to mail.google.com**: A content script intercepts clicks on external links inside Gmail before the browser opens a tab for them, making the reroute instant and flash-free (Gmail-in-a-dedicated-profile is the extension's primary use case). It reads no page content and collects nothing; links on other sites are handled by the tabs fallback instead.
- **Remote code**: None. All code is packaged.

## Privacy disclosures (dashboard form)

- Single purpose: Reroute links clicked in this Chrome profile so they open in another Chrome profile chosen by the user.
- Data collected: none (check nothing in the data disclosure grid).
- Privacy policy URL: https://rsmith4321.github.io/open-links-as/privacy.html

## Assets

- Icon 128x128: extension/icons/icon128.png
- Screenshots 1280x800 (TODO, take after install):
  1. Options page with helper connected and profile dropdown open
  2. Gmail app window + link landing in personal profile (before/after style composite)
  3. The "stays here" domain list
- Small promo tile 440x280: TODO (icon on gradient + one-line tagline)

## Test instructions (reviewer tab)

This extension pairs with a small open-source companion app (Chrome extensions cannot open a different Chrome profile on their own; the helper does that one job). Source and installers: https://github.com/rsmith4321/open-links-as

To test on macOS, in Terminal:
  curl -fsSL https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.sh | sh
On Windows, in PowerShell:
  irm https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.ps1 | iex

Then: 1) have at least two Chrome profiles; 2) install the extension in one of them; 3) the options page opens, shows "Helper connected", pick the other profile as the target; 4) in the first profile open Gmail and click any external link in an email (or just open a tab to any non-Google site). Expected: the link opens in the target profile; the tab in the first profile closes. Without the helper installed, the extension does nothing and links open normally (options page shows "Helper not found" with install instructions).

## Submission mechanics (dashboard walkthrough)

- Account: $5 one-time fee, 2-Step Verification must be ON, contact email is shown publicly (use an alias, not personal Gmail), declare **non-trader** (free non-commercial tool, no address/phone verification needed).
- FIRST upload: use the zip from build.sh, which contains key.pem at the zip root and NO "key" field in manifest.json. That is the documented way to keep our extension ID (aoeenbjdbcdkedapimfapfefnooagjbf, which the helper's allowed_origins is pinned to). Upload as DRAFT and verify the dashboard shows exactly that ID before publishing. All LATER uploads: no key.pem (build.sh will need the key.pem step removed after v1).
- Data disclosure grid: check NOTHING. Certify the three data-use statements. Remote code: No.
- Privacy policy URL: https://rsmith4321.github.io/open-links-as/privacy.html
- Expect manual review, a few days up to ~2 weeks (new developer + nativeMessaging + Gmail content script). Do not resubmit while pending.

## Publish settings

- Visibility: Public
- Regions: all
- Pricing: free
