import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../conformance/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const targets = new Set(["js", "luau", "java", "elixir", "asm"]);
const dirs = readdirSync(root).filter((d) => statSync(join(root, d)).isDirectory());

test("conformance has programs", () => assert.ok(dirs.length > 0));

for (const d of dirs) {
  test(`conformance/${d} is well formed`, () => {
    assert.match(d, /^\d{2,3}-[a-z0-9-]+$/, "folder name is <nn>-<name>");
    const src = join(root, d, "main.rsa");
    const out = join(root, d, "expected.txt");
    assert.ok(existsSync(src), "main.rsa exists");
    assert.ok(existsSync(out), "expected.txt exists");
    const text = readFileSync(src, "utf8");
    assert.ok(!text.includes("\r"), "LF line endings");
    assert.ok(!text.includes("\t"), "spaces, not tabs");
    assert.ok(text.endsWith("\n"), "ends in a newline");
    assert.ok(readFileSync(out, "utf8").endsWith("\n"), "expected output ends in a newline");
    const skip = join(root, d, "skip.txt");
    if (existsSync(skip)) {
      for (const line of readFileSync(skip, "utf8").split("\n").filter(Boolean)) {
        const [t, why] = line.split("#").map((s) => s.trim());
        assert.ok(targets.has(t), `skip target ${t} is known`);
        assert.ok(why, `skip of ${t} gives a reason`);
      }
    }
  });
}
