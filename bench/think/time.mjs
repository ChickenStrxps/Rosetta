#!/usr/bin/env node
// Splits an agent transcript (Claude Code .jsonl) into model time (thinking
// and writing: the gap before each assistant entry) and tool time (tool_use
// to its tool_result), plus turns and output tokens.
//   node bench/think/time.mjs <transcript.jsonl>
import { readFileSync } from "node:fs";

const lines = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((o) => o?.timestamp && o.message);
let last = null, model = 0, tool = 0, turns = 0, outTok = 0;
const uses = new Map(), seen = new Set();
for (const o of lines) {
  const t = Date.parse(o.timestamp), c = o.message.content;
  if (last === null) { last = t; continue; }
  if (o.type === "assistant") {
    model += Math.max(0, t - last); last = t;
    const id = o.message.id;
    if (id && !seen.has(id)) { seen.add(id); turns++; outTok += o.message.usage?.output_tokens ?? 0; }
    for (const x of Array.isArray(c) ? c : []) if (x.type === "tool_use") uses.set(x.id, t);
  } else if (o.type === "user") {
    for (const x of Array.isArray(c) ? c : []) if (x.type === "tool_result" && uses.has(x.tool_use_id)) tool += Math.max(0, t - uses.get(x.tool_use_id));
    last = t;
  }
}
const s = (ms) => (ms / 1000).toFixed(0);
console.log(JSON.stringify({ model_s: +s(model), tool_s: +s(tool), wall_s: +s(Date.parse(lines.at(-1).timestamp) - Date.parse(lines[0].timestamp)), turns, output_tokens: outTok }));
