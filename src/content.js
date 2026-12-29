// Runs on leetcode.com, so requests are same-origin and use your normal login.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const questions = new Map();

  async function gql(query, variables) {
    const csrf = document.cookie.match(/csrftoken=([^;]+)/)?.[1] ?? "";
    const init = {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json", "x-csrftoken": csrf },
      body: JSON.stringify({ query, variables }),
    };
    for (let attempt = 0; ; attempt++) {
      const url = "https://leetcode.com/graphql/";
      // Firefox needs content.fetch to send the request as the page itself.
      const res = globalThis.content?.fetch
        ? await content.fetch(url, cloneInto(init, window))
        : await fetch(url, init);
      if (res.ok) {
        const json = JSON.parse(await res.text()); // parsed here so it can be messaged
        if (json.errors) throw new Error("LeetCode: " + json.errors[0].message);
        return json.data;
      }
      if (attempt >= 4 || (res.status !== 429 && res.status < 500 && res.status !== 403)) {
        throw new Error(`LeetCode request failed (${res.status}). Are you signed in?`);
      }
      await sleep(3000 * 2 ** attempt);
    }
  }

  async function list({ offset, lastKey }) {
    const data = await gql(
      `query($offset: Int!, $limit: Int!, $lastKey: String) {
        submissionList(offset: $offset, limit: $limit, lastKey: $lastKey) {
          lastKey hasNext
          submissions { id titleSlug statusDisplay lang timestamp }
        }
      }`,
      { offset, limit: 20, lastKey }
    );
    if (!data.submissionList) throw new Error("Sign in to LeetCode first.");
    return data.submissionList;
  }

  async function question(titleSlug) {
    if (!questions.has(titleSlug)) {
      const data = await gql(
        `query($titleSlug: String!) {
          question(titleSlug: $titleSlug) {
            questionFrontendId title titleSlug difficulty content topicTags { name }
          }
        }`,
        { titleSlug }
      );
      questions.set(titleSlug, data.question);
    }
    return questions.get(titleSlug);
  }

  async function solution(id) {
    const data = await gql(
      `query($id: Int!) {
        submissionDetails(submissionId: $id) {
          code timestamp statusCode runtimeDisplay runtimePercentile memoryDisplay memoryPercentile
          lang { name }
          question { titleSlug }
        }
      }`,
      { id: Number(id) }
    );
    const d = data.submissionDetails;
    if (!d) return null;
    const q = await question(d.question.titleSlug);
    return {
      submissionId: Number(id),
      accepted: d.statusCode === 10,
      timestamp: Number(d.timestamp),
      lang: d.lang.name,
      code: d.code,
      runtime: d.runtimeDisplay,
      runtimePercentile: d.runtimePercentile,
      memory: d.memoryDisplay,
      memoryPercentile: d.memoryPercentile,
      number: q.questionFrontendId,
      title: q.title,
      slug: q.titleSlug,
      difficulty: q.difficulty,
      tags: q.topicTags.map((t) => t.name),
      content: q.content,
    };
  }

  // sendResponse with "return true" works in both Firefox and Chrome.
  // Errors are sent as data because thrown errors do not survive messaging in every browser.
  api.runtime.onMessage.addListener((msg, _sender, reply) => {
    const job = msg.type === "list" ? list(msg) : msg.type === "solution" ? solution(msg.id) : null;
    if (!job) return;
    job.then((value) => reply({ value }), (e) => reply({ error: e.message }));
    return true;
  });

  // Auto-push: LeetCode polls .../submissions/detail/<id>/check/ after you press Submit.
  // "Run" uses non-numeric ids, so it does not match.
  const seen = new Set();
  async function onSubmit(id) {
    for (let i = 0; i < 15; i++) {
      await sleep(2000);
      const s = await solution(id).catch(() => null);
      if (s && s.code) {
        // statusCode is only final once judging has finished.
        if (s.accepted) api.runtime.sendMessage({ type: "push", solution: s });
        if (s.accepted || i > 5) return;
      }
    }
  }
  new PerformanceObserver((entries) => {
    for (const e of entries.getEntries()) {
      const id = e.name.match(/\/submissions\/detail\/(\d+)\/(?:v\d+\/)?check\//)?.[1];
      if (id && !seen.has(id)) {
        seen.add(id);
        onSubmit(id);
      }
    }
  }).observe({ type: "resource" });

  // Catch up on anything missed (solved on your phone, tab closed early, and so on).
  if (window === window.top) api.runtime.sendMessage({ type: "catchup" });
})();
