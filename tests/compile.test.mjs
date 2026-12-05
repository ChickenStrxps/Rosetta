import { test } from "node:test";
import assert from "node:assert/strict";
import { formatError } from "../src/front.mjs";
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

test("errors point at the cause with a column, a caret and a hint", () => {
  const show = (src) => { try { compile(src, "js"); } catch (e) { return formatError(e, src, "t.rsa"); } };
  assert.equal(show("fn main() =\n  let x = [1, 2\n  print(x)\n"), "t.rsa:2:11: '[' is never closed\n    let x = [1, 2\n            ^");
  assert.match(show("fn main() = print((1 + 2])\n"), /^t\.rsa:1:25: '\]' does not match '\(' opened on line 1/);
  assert.match(show("fn main() = print(lenn([1]))\n"), /^t\.rsa:1:19: 'lenn' is not defined; did you mean 'len'\?/);
  assert.match(show("fn main() = print(zzzzzz)\n"), /'zzzzzz' is not defined\n/);
});
