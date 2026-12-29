// Lists accepted submissions, newest first. `ask` sends a message to the content script.
export async function listAccepted(ask, { pages = Infinity, onPage = () => {}, pause = 1000 } = {}) {
  const out = [];
  let offset = 0;
  let lastKey = null;
  for (let page = 0; page < pages; page++) {
    const res = await ask({ type: "list", offset, lastKey });
    for (const s of res.submissions) {
      if (s.statusDisplay === "Accepted") {
        out.push({ id: s.id, slug: s.titleSlug, lang: s.lang, timestamp: Number(s.timestamp) });
      }
    }
    onPage(out.length);
    if (!res.hasNext) break;
    offset += res.submissions.length;
    lastKey = res.lastKey;
    await new Promise((r) => setTimeout(r, pause));
  }
  return out;
}

// Oldest first, so git history matches the order you solved in.
export function plan(list, { latestOnly = false } = {}) {
  let items = [...list].sort((a, b) => a.timestamp - b.timestamp);
  if (latestOnly) {
    const last = new Map(items.map((s) => [`${s.slug}/${s.lang}`, s]));
    items = items.filter((s) => last.get(`${s.slug}/${s.lang}`) === s);
  }
  return items;
}

export const unwrap = (reply) => {
  if (!reply) throw new Error("No reply from the LeetCode tab. Reload it and try again.");
  if (reply.error) throw new Error(reply.error);
  return reply.value;
};
