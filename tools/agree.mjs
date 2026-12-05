#!/usr/bin/env node
// Agreement table: every conformance program x every target, as a hash of
// its printed output. One process per target (JS runs in this process, all
// Luau programs run in one Lune call) and a content cache, so an unchanged
// suite checks in milliseconds and an edit reruns only the rows it touched.
//   node tools/agree.mjs [--cold] [--json]
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { compile } from "../src/compile.mjs";

const t0 = performance.now();
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cold = process.argv.includes("--cold");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const fnv = (s) => { let h = 0xcbf29ce484222325n; for (const b of Buffer.from(s)) { h ^= BigInt(b); h = (h * 0x100000001b3n) & 0xffffffffffffffffn; } return h.toString(16).padStart(16, "0"); };

const srcFiles = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? srcFiles(p) : p.endsWith(".mjs") ? [p] : []; });
const compilerHash = sha(srcFiles(join(root, "src")).sort().map((p) => readFileSync(p, "utf8")).join("\0") + readFileSync(fileURLToPath(import.meta.url), "utf8"));
const hasLune = spawnSync("lune", ["--version"], { encoding: "utf8" }).status === 0;
const targets = ["js", ...(hasLune ? ["luau"] : [])];

const cdir = join(root, "conformance");
const programs = readdirSync(cdir).filter((d) => existsSync(join(cdir, d, "main.rsa"))).sort().map((name) => {
  const src = readFileSync(join(cdir, name, "main.rsa"), "utf8");
  const skip = existsSync(join(cdir, name, "skip.txt")) ? readFileSync(join(cdir, name, "skip.txt"), "utf8").split("\n").map((l) => l.split("#")[0].trim()).filter(Boolean) : [];
  return { name, src, skip, expected: readFileSync(join(cdir, name, "expected.txt"), "utf8") };
});

const cacheFile = join(root, ".rosetta-cache", "agree.json");
const cache = !cold && existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {};
const next = {};
const cells = {};
const todo = { js: [], luau: [] };
for (const p of programs) for (const t of targets) {
  if (p.skip.includes(t)) continue;
  const key = sha(`${t}\0${compilerHash}\0${p.src}`);
  if (cache[key]) { cells[`${p.name}|${t}`] = cache[key]; next[key] = cache[key]; }
  else todo[t].push({ p, key });
}

const record = (p, t, key, out) => { const v = { out, hash: fnv(out) }; cells[`${p.name}|${t}`] = v; next[key] = v; };
const tRun = performance.now();
for (const { p, key } of todo.js) {
  const lines = [];
  try { new Function("$collect", compile(p.src, "js", { out: "$collect" }))((s) => lines.push(s)); lines.push(""); }
  catch (e) { lines.push(`error: ${e.message}`, ""); }
  record(p, "js", key, lines.join("\n"));
}
if (todo.luau.length) {
  const chunks = todo.luau.map(({ p }, i) => {
    let code;
    try { code = compile(p.src, "luau", { sink: "SINK" }); }
    catch (e) { return `print("\\0" .. "${i}")\nprint(${JSON.stringify(`error: ${e.message}`)})`; }
    return `do\n\tlocal OUT = {}\n\tlocal function SINK(s) table.insert(OUT, s) end\n\tlocal ok, err = pcall(function()\n${code}\n\tend)\n\tif not ok then table.insert(OUT, "error: " .. tostring(err)) end\n\tprint("\\0" .. "${i}")\n\tprint(table.concat(OUT, "\\n"))\nend`;
  });
  const dir = join(root, ".rosetta-cache");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "batch.luau");
  writeFileSync(file, chunks.join("\n"));
  const r = spawnSync("lune", ["run", file], { encoding: "utf8", maxBuffer: 1 << 28 });
  const parts = (r.stdout || "").split(/\0(\d+)\n/);
  const outs = {};
  for (let i = 1; i < parts.length; i += 2) outs[parts[i]] = parts[i + 1];
  todo.luau.forEach(({ p, key }, i) => record(p, "luau", key, outs[i] ?? `error: lune produced no output ${r.stderr || ""}\n`));
}
const runMs = performance.now() - tRun;

let fail = 0;
const rows = programs.map((p) => {
  const want = fnv(p.expected);
  const row = targets.map((t) => (p.skip.includes(t) ? "skip" : cells[`${p.name}|${t}`].hash === want ? "ok" : (fail++, "DIFF")));
  return { name: p.name, row };
});
mkdirSync(dirname(cacheFile), { recursive: true });
writeFileSync(cacheFile, JSON.stringify(next));
const ms = performance.now() - t0;
const reran = todo.js.length + todo.luau.length;

if (process.argv.includes("--json")) console.log(JSON.stringify({ targets, rows, ms, reran }));
else {
  const w = Math.max(...programs.map((p) => p.name.length), 8);
  console.log(["program".padEnd(w), ...targets.map((t) => t.padEnd(5))].join("  "));
  for (const r of rows) console.log([r.name.padEnd(w), ...r.row.map((c) => c.padEnd(5))].join("  "));
  for (const p of programs) for (const t of targets) {
    const c = cells[`${p.name}|${t}`];
    if (!c || c.hash === fnv(p.expected)) continue;
    const got = c.out.split("\n"), want = p.expected.split("\n");
    const i = got.findIndex((l, k) => l !== want[k]);
    console.log(`${p.name} on ${t}, line ${i + 1}: expected ${JSON.stringify(want[i])}, got ${JSON.stringify(got[i])}`);
  }
  if (!hasLune) console.log("luau: skipped (lune not found)");
  console.log(`${programs.length} programs x ${targets.length} targets, ${reran} rerun, ${ms.toFixed(0)} ms (targets ${runMs.toFixed(0)} ms)`);
}
process.exit(fail ? 1 : 0);
