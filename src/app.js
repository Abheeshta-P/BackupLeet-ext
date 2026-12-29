import { client, pushSolutions } from "./github.js";
import { listAccepted, plan, unwrap } from "./leetcode.js";

const api = globalThis.browser ?? globalThis.chrome;
const $ = (s) => document.querySelector(s);
const status = (text) => ($("#status").textContent = text);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const form = $("#settings");

// Must be called straight from a click for Firefox to show the prompt.
const allow = () =>
  api.permissions.request({
    origins: ["https://leetcode.com/*", "https://api.github.com/*"],
  });

async function show() {
  const {
    config,
    autoPush,
    statements,
    history = [],
  } = await api.storage.local.get([
    "config",
    "autoPush",
    "statements",
    "history",
  ]);
  if (config) {
    form.repo.value = config.repo;
    form.token.value = config.token;
    form.email.value = config.email;
  }
  $("#auto").checked = autoPush !== false;
  $("#statements").checked = statements === true;
  renderHistory(history);
  await api.action.setBadgeText({ text: "" });
}

function renderHistory(history) {
  $("#history").replaceChildren(
    ...history.map((h) => {
      const li = document.createElement("li");
      li.textContent = `${h.ok ? "" : "Failed: "}${h.text} (${new Date(h.at).toLocaleString()})`;
      return li;
    }),
  );
}
api.storage.onChanged.addListener(
  (c) => c.history && renderHistory(c.history.newValue),
);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const granted = allow();
    if (!(await granted))
      throw new Error("Permission to reach LeetCode and GitHub was declined.");
    const config = {
      repo: form.repo.value.trim(),
      token: form.token.value.trim(),
    };
    const call = client(config);
    const user = await call("GET", "/user");
    const repo = await call("GET", "");
    if (!repo.permissions?.push)
      throw new Error("This token cannot write to that repository.");
    config.name = user.name || user.login;
    config.email =
      form.email.value.trim() ||
      `${user.id}+${user.login}@users.noreply.github.com`;
    const { config: old } = await api.storage.local.get("config");
    if (old?.repo !== config.repo) await api.storage.local.remove("exportDone");
    await api.storage.local.set({ config });
    form.email.value = config.email;
    status(`Connected to ${repo.full_name}${repo.private ? "" : " (public)"}.`);
  } catch (e) {
    status(e.message);
  }
});

$("#statements").addEventListener("change", (e) =>
  api.storage.local.set({ statements: e.target.checked }),
);
$("#auto").addEventListener("change", (e) =>
  api.storage.local.set({ autoPush: e.target.checked }),
);

async function leetcodeTab() {
  let [tab] = await api.tabs.query({ url: "https://leetcode.com/*" });
  tab ??= await api.tabs.create({
    url: "https://leetcode.com/problemset/",
    active: false,
  });
  for (let i = 0; i < 30; i++) {
    try {
      await api.tabs.sendMessage(tab.id, { type: "ping" });
      return tab.id;
    } catch (e) {
      // "No receiving end" means the content script is not there yet. A tab opened
      // before the extension was installed needs one reload.
      if (/message port closed/i.test(e.message)) return tab.id;
      if (i === 3) await api.tabs.reload(tab.id);
      await sleep(1000);
    }
  }
  throw new Error("Could not reach the LeetCode tab. Reload it and try again.");
}

let paused = false;
$("#pause").addEventListener("click", () => {
  paused = true;
  $("#pause").disabled = true;
  status("Pausing...");
});

// A rate-limit wait can be long, so Pause has to be able to interrupt it.
async function waitUnlessPaused(ms) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) {
    if (paused) throw new Error("Paused.");
  }
}

$("#export").addEventListener("click", async () => {
  const button = $("#export");
  const bar = $("#bar");
  try {
    const granted = allow();
    if (!(await granted)) throw new Error("Permission was declined.");
    const { config } = await api.storage.local.get("config");
    if (!config) throw new Error("Save your GitHub settings first.");
    button.disabled = true;
    paused = false;
    $("#pause").disabled = false;
    $("#pause").hidden = false;
    bar.hidden = false;
    bar.removeAttribute("value");
    const tabId = await leetcodeTab();
    const ask = async (msg) => unwrap(await api.tabs.sendMessage(tabId, msg));
    const list = await listAccepted(ask, {
      onPage: (n) => {
        if (paused) throw new Error("Paused.");
        status(`Reading history: ${n} accepted so far...`);
      },
    });
    const items = plan(list, { latestOnly: $("#latestOnly").checked });
    bar.max = items.length || 1;
    const call = client(config, { log: status, wait: waitUnlessPaused });
    const pushed = await pushSolutions(
      call,
      { ...config, statements: $("#statements").checked },
      items,
      {
        shouldStop: () => paused,
        load: async (item) => {
          await sleep(1000); // be gentle with LeetCode
          return ask({ type: "solution", id: item.id });
        },
        onProgress: (i, n, s) => {
          bar.value = i;
          status(`${i} of ${n}: ${s.number}. ${s.title}`);
        },
      },
    );
    if (paused) {
      status(
        `Paused. ${pushed} ${pushed === 1 ? "commit" : "commits"} saved. Press Resume export to continue.`,
      );
      return;
    }
    await api.storage.local.set({ exportDone: true });
    button.textContent = "Export to GitHub";
    bar.value = bar.max;
    status(
      `Done. ${pushed} ${pushed === 1 ? "commit" : "commits"} pushed. Auto-push is ${$("#auto").checked ? "on" : "off"}.`,
    );
  } catch (e) {
    status(`${e.message}\nPress Resume export to continue where it stopped.`);
    button.textContent = "Resume export";
  } finally {
    button.disabled = false;
    button.textContent = paused ? "Resume export" : button.textContent;
    $("#pause").hidden = true;
  }
});

addEventListener(
  "beforeunload",
  (e) => $("#export").disabled && e.preventDefault(),
);
show();
