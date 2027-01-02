<div align="center">
  <img src="icons/1024.png" alt="BackupLeet icon" width="96" height="96" />
  <h1>BackupLeet</h1>
  <p>Back up your accepted LeetCode solutions to your own GitHub repository. Export your whole history once, then let new accepted submissions push themselves.</p>
  <p>
    <a href="https://addons.mozilla.org/en-US/firefox/addon/backupleet/"><img alt="Get BackupLeet for Firefox" src="https://img.shields.io/badge/Firefox-Get%20the%20add--on-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white" /></a>
    <a href="#chrome--edge--brave"><img alt="Install on Chrome, Edge or Brave" src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Brave-Load%20unpacked-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" /></a>
  </p>
  <p><a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green" /></a></p>
</div>

- Commits dated when you solved each problem
- Auto-push when a submission is accepted
- README index by difficulty and topic, with runtime and memory stats
- Pause and resume long exports
- Optional problem statements (off by default)

Works on Firefox 140+, Chrome, Edge and Brave.

## 1. Install

### Firefox
[Install BackupLeet from Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/backupleet/), then continue to step 2.

### Chrome / Edge / Brave
1. Get the code: click the green **Code** button, then **Download ZIP** and unzip it, or run
   `git clone https://github.com/Abheeshta-P/BackupLeet-ext.git`
2. Open `chrome://extensions` (`edge://extensions` or `brave://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.

There is nothing to build. Keep the folder, because the browser loads the extension from it.

## 2. Set up GitHub
1. Create a **new** repository for your solutions, separate from this one. Private is recommended.
2. [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new):
   - **Repository access:** only your solutions repository
   - **Permissions:** Contents, read and write
   - Set an expiry date

## 3. Export
1. Sign in at [leetcode.com](https://leetcode.com).
2. The BackupLeet settings tab opens when you install it. You can reopen it from the toolbar icon.
3. Enter the repository as `owner/name` and the token, then click **Save and test**.
4. Tick **Include problem statements** if you want them.
5. Click **Export to GitHub**. Keep the settings tab and a LeetCode tab open until it finishes.

After one completed export, new accepted submissions are pushed automatically.

## Good to know
- GitHub limits how fast content can be created (roughly 500 writes an hour, two per solution),
  so several hundred solutions can take over an hour. BackupLeet waits and continues.
- To stop, click **Pause** or close the settings tab. Exporting again skips what is already pushed.
- A catch-up check of your latest 20 submissions runs when you open LeetCode (at most every 10 minutes).
- For backdated commits to count on your contribution graph, the commit email must belong to your
  account. For a private repository, also enable private contributions on your profile.
- The token is stored unencrypted in the extension's local storage, so limit it to one repository.
- Problem statements belong to LeetCode. Think before publishing them.
- Only leetcode.com is supported (not leetcode.cn).

## Screenshots

| Connect GitHub | Export history and auto-push |
| :---: | :---: |
| <img alt="BackupLeet settings page for connecting a GitHub repository" src="https://github.com/user-attachments/assets/9740a16d-4d6f-4ce5-9cb4-d668df92dcc0" /> | <img alt="BackupLeet export finished, with recent auto-push activity" src="https://github.com/user-attachments/assets/b2dca31e-f505-465d-b6ee-09ffec9ac05e" /> |
| Use a token limited to one repository | New accepted submissions are pushed automatically |


## Support
If BackupLeet helps you, a **star** is appreciated. Found a bug? [Open an issue](https://github.com/Abheeshta-P/BackupLeet-ext/issues).

## Development
Run the tests with `npm test`. They need Node.js and use a fake GitHub.

## Privacy
No server, analytics or tracking. See the [privacy policy](PRIVACY.md).

## Disclaimer
This project is not affiliated with, endorsed by or sponsored by GitHub or LeetCode.
It was developed for personal use and is shared for the community.
All LeetCode questions and problem statements belong to LeetCode. The MIT license covers only
this extension's code, not any LeetCode content.

## License
[MIT](LICENSE)
