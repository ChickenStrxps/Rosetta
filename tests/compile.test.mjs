import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "../src/compile.mjs";

const run = (src) => { const out = []; new Function("$collect", compile(src, "js", { out: "$collect" }))((s) => out.push(s)); return out; };
const err = (src) => assert.throws(() => compile(src, "js"));

test("integer and float division differ", () => {
  assert.deepEqual(run("fn main() =\n  print(7 / 2)\n  print(7.0 / 2.0)\n"), ["3", "3.5"]);
});
test("errors name the line and the problem", () => {
  assert.throws(() => compile("fn main() =\n  print(nope)\n", "js"), /line 2: 'nope' is not defined/);
  assert.throws(() => compile("fn f(a) = a\nfn main() = f(1, 2)\n", "js"), /takes 1 argument, got 2/);
  err("fn main() =\n\tprint(1)\n");
  err("fn main() =\n  let x = 1\n");
});
test("both targets compile every construct", () => {
  const src = "fn f(r) = if r.a > 0 then [r.a] ++ [2] else []\nfn main() =\n  let g = fn(x) = x * 2.0\n  print(map(f({a: 1}), g))\n";
  assert.deepEqual(run(src), ["[2, 4]"]);
  assert.match(compile(src, "luau"), /rt_cat/);
});
