---
title: "Privacy Policy"
updated_at: "20-12-2026"
---

DualSenseZeroCloud ("DSZCloud", "we", "us") is a browser-based tool for testing, diagnosing, and calibrating DualSense controllers. This policy explains what information DSZCloud handles and what happens to it.

**In short:** everything runs in your browser. We don't have accounts, we don't use analytics or tracking, and your controller data never leaves your device.

## Controller Data

To show your controller's state, DSZCloud reads data from it directly in your browser, using one of two browser features:

- **Gamepad API**: available in all modern browsers. It gives access to buttons, sticks, and triggers once you press a button on the controller.
- **WebHID**: available in Chromium-based browsers, and only after you explicitly grant access. It adds the touchpad, battery level, motion sensors, firmware and hardware details, the serial number, and the controller's body color.

This data is processed in your browser's memory, only to display it and run the tools you use. It's never sent to us or to anyone else, and it's discarded when you close the page.

You can revoke WebHID access at any time from your browser's site settings.

## Data Stored in Your Browser

DSZCloud saves a few preferences in your browser's local storage, so they're still there next time:

| Key                 | What it stores                                  |
| :------------------ | :---------------------------------------------- |
| `theme`             | Your light, dark, or system theme preference    |
| `nerd-mode`         | Whether Nerd Mode is turned on                  |
| `lightbar-color`    | The light bar color you picked                  |
| `stick-calibration` | Your stick calibration values, if you saved any |

These values stay on your device and are never transmitted. You can remove them at any time by clearing your browser's site data for DSZCloud, or remove the calibration from the Calibration page.

## What We Don't Do

- We don't use cookies.
- We don't use analytics, advertising, or tracking of any kind.
- We don't load third-party scripts or fonts.
- We don't collect personal information, and we don't sell or share data with anyone.

## Hosting

Like any website, DSZCloud is served by a hosting provider, which may automatically keep standard server logs (such as IP address, browser type, and the pages requested) for security and reliability. DSZCloud doesn't add anything to these logs, and doesn't use them to identify or track you.

## External Links

DSZCloud links to other websites, such as GitHub. Those sites have their own privacy policies, and we're not responsible for how they handle your data.

## Changes to This Policy

If this policy changes, the updated version will be published on this page with a new date.

## Contact

Questions about this policy? [Open an issue on GitHub](https://github.com/danfq/DualSenseZeroCloud/issues).
