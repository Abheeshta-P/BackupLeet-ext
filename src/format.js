const EXT = {
  cpp: "cpp", java: "java", python: "py2.py", python3: "py", c: "c", csharp: "cs",
  javascript: "js", typescript: "ts", php: "php", swift: "swift", kotlin: "kt",
  dart: "dart", golang: "go", ruby: "rb", scala: "scala", rust: "rs", racket: "rkt",
  erlang: "erl", elixir: "ex", mysql: "sql", mssql: "mssql.sql", oraclesql: "oracle.sql",
  postgresql: "pg.sql", pythondata: "pandas.py", bash: "sh", react: "jsx",
};

export const INDEX_PATH = ".backupleet/index.json";
export const OLD_INDEX_PATH = ".leetsync/index.json"; // used before the rename
const REPO_URL = "https://github.com/Abheeshta-P/BackupLeet-ext";
const OWN = "Solutions are my own. This repository is not affiliated with LeetCode.";
const note = (statements) => (statements ? "Problem statements belong to LeetCode and are included for personal reference. " : "") + OWN;

export const folder = (s) => `${String(s.number).padStart(4, "0")}-${s.slug}`.replaceAll(" ", "-");
export const fileName = (s) => `solution.${EXT[s.lang] ?? s.lang + ".txt"}`;

const stat = (value, pct) => (value ? value + (pct ? ` (beats ${pct.toFixed(1)}%)` : "") : "n/a");

// Adds a solution to the index. Returns false if the repo already has this one or a newer one.
export function addToIndex(index, s) {
  const p = (index[s.slug] ??= { solutions: {} });
  const old = p.solutions[s.lang];
  if (old && old.timestamp >= s.timestamp) return false;
  Object.assign(p, { number: s.number, title: s.title, difficulty: s.difficulty, tags: s.tags });
  const { timestamp, submissionId, runtime, runtimePercentile, memory, memoryPercentile } = s;
  p.solutions[s.lang] = {
    file: fileName(s), timestamp, submissionId, runtime, runtimePercentile, memory, memoryPercentile,
  };
  return true;
}

export function problemReadme(s, problem, statements = false) {
  const rows = Object.entries(problem.solutions).map(([lang, x]) =>
    `| [${lang}](./${x.file}) | ${stat(x.runtime, x.runtimePercentile)} | ${stat(x.memory, x.memoryPercentile)} | ${new Date(x.timestamp * 1000).toISOString().slice(0, 10)} |`);
  return [
    `# ${s.number}. ${s.title}`,
    `**${s.difficulty}** · [LeetCode](https://leetcode.com/problems/${s.slug}/)` +
      (s.tags.length ? ` · ${s.tags.join(", ")}` : ""),
    "| Solution | Runtime | Memory | Solved |\n|---|---|---|---|\n" + rows.join("\n"),
    ...(statements ? ["## Problem", s.content || "_Statement not available (premium problem)._"] : []),
    "---",
    `_${note(statements)}_`,
  ].join("\n\n") + "\n";
}

export function rootReadme(index, statements = false) {
  const problems = Object.entries(index).sort((a, b) => Number(a[1].number) - Number(b[1].number));
  const count = (d) => problems.filter(([, p]) => p.difficulty === d).length;
  const link = ([slug, p]) => `[${p.title}](./${folder({ number: p.number, slug })}/)`;
  let out = `# LeetCode solutions\n\nSynced with [BackupLeet](${REPO_URL}).\n\n**${problems.length} solved**: ${count("Easy")} easy, ${count("Medium")} medium, ${count("Hard")} hard\n`;
  for (const d of ["Easy", "Medium", "Hard"]) {
    const rows = problems.filter(([, p]) => p.difficulty === d);
    if (!rows.length) continue;
    out += `\n## ${d}\n\n| # | Title | Languages |\n|---|---|---|\n`;
    out += rows.map((r) => `| ${r[1].number} | ${link(r)} | ${Object.keys(r[1].solutions).join(", ")} |`).join("\n") + "\n";
  }
  const topics = {};
  for (const r of problems) for (const t of r[1].tags) (topics[t] ??= []).push(link(r));
  out += "\n## By topic\n\n";
  out += Object.keys(topics).sort().map((t) => `- **${t}**: ${topics[t].join(", ")}`).join("\n") + "\n";
  return out + `\n---\n\n_${note(statements)}_\n`;
}
