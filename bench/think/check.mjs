#!/usr/bin/env node
// Grades the thinking bench: the three W900 edit tasks in tasks.md.
//   node bench/think/check.mjs <BrickedAndLayered worktree>
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const wt = process.argv[2];
if (!wt) { console.error("usage: check.mjs <BrickedAndLayered worktree>"); process.exit(2); }
const car = join(wt, "tools/prototypes/car");
const list = [];
globalThis.CarMockup = { IN: 1 / 12, register: (m) => list.push(typeof m === "function" ? m({ IN: 1 / 12 }) : m) };
new Function(readFileSync(join(car, "mockups/w900.js"), "utf8"))();
const truck = list.find((m) => m.id === "w900");
// Frozen copy of the lint the bench started with, so grading never moves between rounds.
const { lintProfile } = await import(new URL("./lint.frozen.mjs", import.meta.url).href);
const IN = 12, results = [];
const ok = (name, pass, detail) => results.push({ name, pass: !!pass, detail });

// 1. No shape faults anywhere.
const warns = truck.parts.filter((p) => p.shape === "body").flatMap((p) => lintProfile(p.name, p.profile));
ok("shape faults fixed", warns.length === 0, warns.join("; ") || "lint clean");

// 2. Sleeper is a 48 in AeroCab (profile length within 2 in) and still sits behind the cab.
const sl = truck.parts.find((p) => /sleeper/i.test(p.name) && p.shape === "body");
const cab = truck.parts.find((p) => p.name === "Cab");
const zs = (p) => p.profile.map((q) => q[0] + p.pos[2]);
const len = sl ? (Math.max(...zs(sl)) - Math.min(...zs(sl))) * IN : 0;
ok("sleeper 48 in", sl && Math.abs(len - 48) <= 2 && Math.min(...zs(sl)) >= Math.max(...zs(cab)) - 0.01, `sleeper ${len.toFixed(1)} in`);

// 3. Air horns on the cab roof: named horn, both sides, resting on the roof within the cab's length.
const roof = Math.max(...cab.profile.map((q) => q[1] + cab.pos[1]));
const horns = truck.parts.filter((p) => /horn/i.test(p.name));
const hside = new Set(horns.flatMap((p) => (p.mirror ? [-1, 1] : [Math.sign(p.pos[0])])));
const czs = zs(cab);
const bottom = (p) => p.pos[1] - (p.shape === "cylinder" ? p.d ?? p.size?.[1] ?? 0 : p.size[1]) / 2;
const onRoof = horns.every((p) => Math.abs(bottom(p) - roof) * IN <= 3 && p.pos[2] >= Math.min(...czs) && p.pos[2] <= Math.max(...czs));
ok("roof air horns", horns.length && hside.has(-1) && hside.has(1) && onRoof, `${horns.length} horn parts, sides ${[...hside].join(",")}, roof ${(roof * IN).toFixed(0)} in`);

// 4. Proportions still within 3% (viewer measures them).
const r = spawnSync("node", [join(car, "sheet.mjs"), "w900", "--views", "side", "--out", "bench-check"], { encoding: "utf8" });
const rows = (r.stdout || "").split("\n").filter((l) => /^\s+(ok|FAIL)\s/.test(l));
ok("proportions", rows.length === 4 && rows.every((l) => /^\s+ok/.test(l)), rows.map((l) => l.trim()).join(" | ") || r.stderr);

for (const x of results) console.log(`${x.pass ? "PASS" : "FAIL"} ${x.name}: ${x.detail}`);
const score = results.filter((x) => x.pass).length;
console.log(`score ${score}/${results.length}`);
process.exit(score === results.length ? 0 : 1);
