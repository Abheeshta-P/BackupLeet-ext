import { client, pushSolutions } from "./github.js";
import { listAccepted, plan, unwrap } from "./leetcode.js";

const api = globalThis.browser ?? globalThis.chrome;
let queue = Promise.resolve(); // one push at a time
let lastCatchup = 0;

async function record(text, ok = true) {
  const { history = [] } = await api.storage.local.get("history");
  history.unshift({ at: Date.now(), text, ok });
  await api.storage.local.set({ history: history.slice(0, 30) });
  await api.action.setBadgeText({ text: ok ? "" : "!" });
}

async function push(items, load) {
  const { config, autoPush, statements } = await api.storage.local.get(["config", "autoPush", "statements"]);
  if (!config || autoPush === false) return;
  await pushSolutions(client(config), { ...config, statements: statements === true }, items, {
    load,
    onProgress: (_i, _n, s) => record(`Pushed ${s.number}. ${s.title} (${s.lang})`),
  });
}

async function catchup(tabId) {
  // Only after a full export, otherwise newer commits would hide older history.
  const { exportDone } = await api.storage.local.get("exportDone");
  if (!exportDone || Date.now() - lastCatchup < 10 * 60 * 1000) return;
  lastCatchup = Date.now();
  const ask = async (msg) => unwrap(await api.tabs.sendMessage(tabId, msg));
  const recent = await listAccepted(ask, { pages: 1 });
  await push(plan(recent), (item) => ask({ type: "solution", id: item.id }));
}

api.runtime.onMessage.addListener((msg, sender) => {
  let job;
  if (msg.type === "push") job = () => push([msg.solution]);
  else if (msg.type === "catchup" && sender.tab) job = () => catchup(sender.tab.id);
  else return;
  queue = queue.then(job).catch((e) => record(e.message, false));
});

api.action.onClicked.addListener(() => api.tabs.create({ url: api.runtime.getURL("src/app.html") }));
api.runtime.onInstalled.addListener(() => api.tabs.create({ url: api.runtime.getURL("src/app.html") }));
