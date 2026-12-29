import { INDEX_PATH, OLD_INDEX_PATH, addToIndex, folder, fileName, problemReadme, rootReadme } from "./format.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function client({ token, repo }, { fetchFn = (...a) => fetch(...a), wait = sleep, log = () => {} } = {}) {
  return async function call(method, path, body) {
    for (let attempt = 0; ; attempt++) {
      const url = path.startsWith("/user") ? `https://api.github.com${path}` : `https://api.github.com/repos/${repo}${path}`;
      const res = await fetchFn(url, {
        method,
        cache: "no-store",
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/vnd.github+json",
          "x-github-api-version": "2022-11-28",
        },
        body: body && JSON.stringify(body),
      });
      if (res.ok) return res.json();
      const text = await res.text();
      const retryAfter = Number(res.headers.get("retry-after"));
      const limited = res.status === 429 || (res.status === 403 && (retryAfter || /rate limit/i.test(text)));
      if ((limited || res.status >= 500) && attempt < 8) {
        const reset = Number(res.headers.get("x-ratelimit-reset"));
        const untilReset = res.headers.get("x-ratelimit-remaining") === "0" && reset ? reset - Date.now() / 1000 + 5 : 0;
        const seconds = Math.ceil(retryAfter || untilReset || 60 * 2 ** Math.min(attempt, 4));
        log(`GitHub rate limit or outage, waiting ${seconds}s...`);
        await wait(seconds * 1000);
        continue;
      }
      throw Object.assign(new Error(`GitHub ${res.status} on ${method} ${path}: ${text.slice(0, 200)}`), { status: res.status });
    }
  };
}

const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

// Reads the branch head and the index of what has already been pushed.
export async function readRepo(call) {
  const { default_branch: branch } = await call("GET", "");
  let ref;
  try {
    ref = await call("GET", `/git/ref/heads/${branch}`);
  } catch (e) {
    if (e.status !== 409 && e.status !== 404) throw e;
    // The Git data API does not work on an empty repo, so create the first commit.
    await call("PUT", "/contents/README.md", { message: "Initial commit", content: btoa("# LeetCode solutions\n") });
    ref = await call("GET", `/git/ref/heads/${branch}`);
  }
  const head = ref.object.sha;
  const commit = await call("GET", `/git/commits/${head}`);
  const readIndex = async (path) => {
    try {
      const file = await call("GET", `/contents/${path}?ref=${head}`);
      return JSON.parse(decode(file.content || (await call("GET", `/git/blobs/${file.sha}`)).content));
    } catch (e) {
      if (e.status !== 404) throw e;
      return null;
    }
  };
  let index = await readIndex(INDEX_PATH);
  let legacy = false;
  if (!index) {
    index = await readIndex(OLD_INDEX_PATH);
    legacy = Boolean(index);
  }
  index ??= {};
  return { branch, head, tree: commit.tree.sha, index, legacy };
}

// One commit per solution, dated when it was submitted. The branch is moved every
// `batch` commits, so an interrupted export resumes from the last moved point.
export async function pushSolutions(call, config, items, { load = (x) => x, onProgress = () => {}, batch = 10, shouldStop = () => false } = {}) {
  let state = await readRepo(call);
  let pending = [];
  let pushed = 0;
  let conflicts = 0;
  let parent = state.head;

  const flush = async () => {
    if (parent === state.head) return true;
    try {
      await call("PATCH", `/git/refs/heads/${state.branch}`, { sha: parent, force: false });
    } catch (e) {
      if (e.status !== 422 || ++conflicts > 3) throw e;
      return false; // Someone else pushed. Rebuild on top of their commit.
    }
    state.head = parent;
    pushed += pending.length;
    pending = [];
    return true;
  };

  const queue = [...items];
  let stopped = false;
  for (let i = 0; i < queue.length || pending.length; ) {
    // Drop the remaining items once; what is already committed still gets saved below.
    if (!stopped && shouldStop()) {
      stopped = true;
      queue.length = i;
    }
    if (i < queue.length) {
      const item = queue[i++];
      // Skip without downloading when the index already covers it.
      const known = state.index[item.slug]?.solutions[item.lang];
      if (known && known.timestamp >= item.timestamp) continue;
      const s = await load(item);
      if (!s || !addToIndex(state.index, s)) continue;

      const date = new Date(s.timestamp * 1000).toISOString();
      const file = (path, content) => ({ path, mode: "100644", type: "blob", content });
      const dir = folder(s);
      const tree = await call("POST", "/git/trees", {
        base_tree: state.tree,
        tree: [
          file(`${dir}/${fileName(s)}`, s.code.endsWith("\n") ? s.code : s.code + "\n"),
          file(`${dir}/README.md`, problemReadme(s, state.index[s.slug], config.statements)),
          file("README.md", rootReadme(state.index, config.statements)),
          file(INDEX_PATH, JSON.stringify(state.index, null, 1) + "\n"),
          // A null sha deletes the old index file.
          ...(state.legacy ? [{ path: OLD_INDEX_PATH, mode: "100644", type: "blob", sha: null }] : []),
        ],
      });
      const who = { name: config.name, email: config.email, date };
      const commit = await call("POST", "/git/commits", {
        message: `${s.number}. ${s.title} (${s.lang})`,
        tree: tree.sha,
        parents: [parent],
        author: who,
        committer: who,
      });
      state.tree = tree.sha;
      state.legacy = false;
      parent = commit.sha;
      pending.push(item);
      onProgress(i, queue.length, s);
    }
    if (pending.length >= batch || (i >= queue.length && pending.length)) {
      if (!(await flush())) {
        queue.splice(i, 0, ...pending);
        pending = [];
        state = await readRepo(call);
        parent = state.head;
      }
    }
  }
  return pushed;
}
