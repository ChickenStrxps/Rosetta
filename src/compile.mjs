// One entry point: source text to target source.
import { parse } from "./front.mjs";
import { check } from "./check.mjs";
import { emitJs } from "./backend/js.mjs";
import { emitLuau } from "./backend/luau.mjs";

export const TARGETS = { js: emitJs, luau: emitLuau };

export function compile(src, target, opts = {}) {
  const emit = TARGETS[target];
  if (!emit) throw new Error(`unknown target '${target}' (have: ${Object.keys(TARGETS).join(", ")})`);
  return emit(check(parse(src)), opts);
}
