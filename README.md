# BackupLeet

Source: https://github.com/Abheeshta-P/BackupLeet-ext

Exports your accepted LeetCode history to GitHub, then pushes new accepted submissions automatically.

## Install on Firefox (140+)
1. Unzip.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, pick `manifest.json`.
3. The settings tab opens. Click the toolbar button to reopen it.

Temporary add-ons are removed when Firefox restarts. To keep it installed, upload the zip to
addons.mozilla.org as an **unlisted** add-on and install the signed file they give back.

## Install on Chrome / Edge / Brave
Open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, pick this folder.

## Use
1. Create an empty private repo and a fine-grained token for it (Contents: read and write).
2. Sign in at leetcode.com.
3. Save the settings, then press **Export to GitHub**. Try a new test repo first.

## Good to know
- GitHub limits how fast content can be created (roughly 500 writes an hour, two per solution),
  so a history of several hundred solutions can take over an hour. It waits and continues.
- If it stops, press Export again. It skips what is already in the repo.
- Auto-push turns fully on after one completed export. A catch-up check of your latest
  20 submissions runs when you open LeetCode (at most every 10 minutes).
- For backdated commits to count on your contribution graph, the commit email must belong to your
  account, and private contributions must be enabled on your profile if the repo is private.
- The token is stored unencrypted in the extension's local storage, so limit it to one repo.
- leetcode.com only (not leetcode.cn).

## Tests
`npm test`

## Disclaimer
This project is not affiliated with, endorsed by or sponsored by GitHub or LeetCode.
It was developed for personal use and is shared for the community.
All LeetCode questions and problem statements belong to LeetCode. The MIT license covers only
this extension's code, not any LeetCode content.

## License
[MIT](LICENSE)