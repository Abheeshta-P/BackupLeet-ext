import test from "node:test";
import assert from "node:assert/strict";
import { client, pushSolutions } from "../src/github.js";
import { listAccepted, plan } from "../src/leetcode.js";

function fakeGitHub({ empty = false } = {}) {
  const trees = { t0: {} };
  const commits = { c0: { tree: "t0", parents: [] } };
  let head = empty ? null : "c0";
  let n = 0;
  const gh = { commits, trees, fail: [], get head() { return head; }, set head(v) { head = v; } };
  gh.fetch = async (url, { method, body }) => {
    const path = url.replace("https://api.github.com/repos/me/repo", "");
    const b = body && JSON.parse(body);
    const reply = (status, data, headers = {}) =>
      ({ ok: status < 300, status, headers: new Headers(headers), json: async () => data, text: async () => JSON.stringify(data) });
    const forced = gh.fail.find((f) => f.match(method, path));
    if (forced) { gh.fail.splice(gh.fail.indexOf(forced), 1); forced.effect?.(); return reply(forced.status, { message: forced.message }, forced.headers); }
    if (path === "") return reply(200, { default_branch: "main" });
    if (path === "/git/ref/heads/main") return head ? reply(200, { object: { sha: head } }) : reply(409, {});
    if (path === "/contents/README.md") { head = "c0"; return reply(201, {}); }
    if (method === "GET" && path.startsWith("/git/commits/")) return reply(200, { tree: { sha: commits[path.split("/").pop()].tree } });
    if (path.startsWith("/contents/.")) {
      const ref = path.split("ref=")[1];
      const file = trees[commits[ref].tree][path.slice("/contents/".length).split("?")[0]];
      return file ? reply(200, { content: Buffer.from(file).toString("base64") }) : reply(404, {});
    }
    if (path === "/git/trees") {
      const sha = "t" + ++n;
      trees[sha] = { ...trees[b.base_tree], ...Object.fromEntries(b.tree.map((e) => [e.path, e.content])) };
      for (const e of b.tree) if (e.sha === null) delete trees[sha][e.path];
      return reply(201, { sha });
    }
    if (path === "/git/commits") { const sha = "c" + ++n; commits[sha] = b; return reply(201, { sha }); }
    if (path === "/git/refs/heads/main") {
      let c = b.sha;
      while (c && c !== head) c = commits[c].parents[0];
      if (!c) return reply(422, { message: "not a fast forward" });
      head = b.sha;
      return reply(200, {});
    }
    throw new Error("unexpected " + method + " " + path);
  };
  gh.log = () => { const out = []; for (let c = head; c && c !== "c0"; c = commits[c].parents[0]) out.unshift(commits[c]); return out; };
  return gh;
}

const config = { repo: "me/repo", token: "x", name: "Me", email: "me@x.dev" };
const call = (gh) => client(config, { fetchFn: gh.fetch, wait: async () => {} });
const sol = (id, extra = {}) => ({
  id, submissionId: id, slug: "two-sum", number: "1", title: "Two Sum", difficulty: "Easy", tags: ["Array", "Hash Table"],
  lang: "python3", timestamp: 1600000000 + id, code: `# v${id} é`, content: "<p>statement</p>",
  runtime: "1 ms", runtimePercentile: 99.5, memory: "17 MB", memoryPercentile: 40, ...extra,
});

test("commits are ordered, backdated and laid out", async () => {
  const gh = fakeGitHub();
  const items = plan([sol(3, { slug: "add-two-numbers", number: "2", title: "Add Two Numbers", difficulty: "Medium" }), sol(1), sol(2)]);
  assert.equal(await pushSolutions(call(gh), config, items, { batch: 2 }), 3);
  const log = gh.log();
  assert.equal(log.length, 3);
  assert.equal(log[0].author.date, new Date(1600000001000).toISOString());
  const files = gh.trees[log[2].tree];
  assert.equal(files["0001-two-sum/solution.py"], "# v2 é\n");
  assert.match(files["0001-two-sum/README.md"], /beats 99\.5%[\s\S]*statement/);
  assert.match(files["README.md"], /2 solved[\s\S]*Hash Table/);
  assert.match(files["README.md"], /not affiliated with LeetCode/);
  assert.match(files["README.md"], /^# LeetCode solutions\n\nSynced with \[BackupLeet\]/);
  assert.match(files["README.md"], /Synced with \[BackupLeet\]\(https:\/\/github\.com\/Abheeshta-P\/BackupLeet-ext\)/);
  assert.match(files["0001-two-sum/README.md"], /not affiliated with LeetCode/);
});

test("rerunning pushes nothing and downloads nothing", async () => {
  const gh = fakeGitHub();
  await pushSolutions(call(gh), config, [sol(1), sol(2)]);
  let loads = 0;
  assert.equal(await pushSolutions(call(gh), config, [sol(1), sol(2)], { load: (x) => (loads++, x) }), 0);
  assert.equal(loads, 0);
});

test("resumes after a crash mid-export", async () => {
  const gh = fakeGitHub();
  const items = [sol(1), sol(2), sol(3), sol(4)];
  await assert.rejects(pushSolutions(call(gh), config, items, { batch: 2, load: (x) => { if (x.id === 4) throw new Error("boom"); return x; } }));
  assert.equal(gh.log().length, 2);
  assert.equal(await pushSolutions(call(gh), config, items), 2);
  assert.equal(gh.log().length, 4);
});

test("waits out rate limits and rebuilds if the branch moved", async () => {
  const gh = fakeGitHub();
  gh.fail.push({ match: (m, p) => p === "/git/trees", status: 403, message: "secondary rate limit", headers: { "retry-after": "1" } });
  gh.fail.push({
    match: (m) => m === "PATCH", status: 422, message: "not a fast forward",
    effect: () => { gh.commits.other = { tree: "t0", parents: ["c0"] }; gh.head = "other"; },
  });
  assert.equal(await pushSolutions(call(gh), config, [sol(1), sol(2)]), 2);
  assert.equal(gh.log().length, 3);
});

test("handles an empty repo", async () => {
  const gh = fakeGitHub({ empty: true });
  assert.equal(await pushSolutions(call(gh), config, [sol(1)]), 1);
});

test("pagination keeps accepted only; latestOnly dedupes", async () => {
  const row = (id, statusDisplay = "Accepted") => ({ id, titleSlug: "a", lang: "cpp", statusDisplay, timestamp: String(id) });
  const pages = [{ submissions: [row(3), row(2, "Wrong Answer")], hasNext: true, lastKey: "k" }, { submissions: [row(1)], hasNext: false }];
  const list = await listAccepted(async () => pages.shift(), { pause: 0 });
  assert.deepEqual(plan(list).map((s) => s.id), [1, 3]);
  assert.deepEqual(plan(list, { latestOnly: true }).map((s) => s.id), [3]);
});

test("resumes a repo exported under the old name", async () => {
  const gh = fakeGitHub();
  await pushSolutions(call(gh), config, [sol(1)]);
  const files = gh.trees[gh.commits[gh.head].tree];
  files[".leetsync/index.json"] = files[".backupleet/index.json"];
  delete files[".backupleet/index.json"];
  assert.equal(await pushSolutions(call(gh), config, [sol(1), sol(2)]), 1);
  const after = gh.trees[gh.commits[gh.head].tree];
  assert.ok(after[".backupleet/index.json"]);
  assert.equal(after[".leetsync/index.json"], undefined);
});

test("pause saves what was committed and resume finishes the rest", async () => {
  const gh = fakeGitHub();
  const items = [sol(1), sol(2), sol(3)];
  let done = 0;
  assert.equal(await pushSolutions(call(gh), config, items, { onProgress: () => done++, shouldStop: () => done >= 2 }), 2);
  assert.equal(gh.log().length, 2);
  assert.equal(await pushSolutions(call(gh), config, items), 1);
});
