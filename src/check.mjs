// Light type pass for the first slice. It finds unbound names and wrong
// argument counts, and gives every expression a coarse type (int, float,
// str, bool, arr, rec, fn, unit or any) so backends can pick integer or
// float division and print numbers the same way on every target.
// Full inference arrives with roadmap M2.
import { RosettaError, nearest } from "./front.mjs";

export const BUILTINS = {
  print: { n: 1, ty: "unit" }, str: { n: 1, ty: "str" }, len: { n: 1, ty: "int" },
  range: { n: 1, ty: "arr" }, map: { n: 2, ty: "arr" }, filter: { n: 2, ty: "arr" },
  fold: { n: 3, ty: "any" }, sum: { n: 1, ty: "any" }, concat: { n: 1, ty: "arr" },
  float: { n: 1, ty: "float" }, int: { n: 1, ty: "int" },
  sqrt: { n: 1, ty: "float" }, sin: { n: 1, ty: "float" }, cos: { n: 1, ty: "float" },
  atan2: { n: 2, ty: "float" }, hypot: { n: 2, ty: "float" }, abs: { n: 1, ty: "any" },
  min: { n: 2, ty: "any" }, max: { n: 2, ty: "any" }, floor: { n: 1, ty: "int" }, pi: { n: 0, ty: "float" },
};

const NAMED = { i64: "int", f64: "float", str: "str", bool: "bool" };
const tyOf = (t) => (t ? NAMED[t.name] || (t.name === "vec" || t.name === "mat" || t.name === "arr" ? "arr" : "rec") : null);
const num = (t) => t === "int" || t === "float";

export function check(prog) {
  const fns = new Map();
  const undef = (name, local, line, col) => {
    const near = nearest(name, [...local, ...fns.keys(), ...Object.keys(BUILTINS)]);
    return new RosettaError(`'${name}' is not defined${near ? `; did you mean '${near}'?` : ""}`, line, col);
  };
  for (const f of prog.fns) {
    if (fns.has(f.name)) throw new RosettaError(`function '${f.name}' is defined twice`, f.at);
    if (BUILTINS[f.name]) throw new RosettaError(`'${f.name}' is a built-in; pick another name`, f.at);
    fns.set(f.name, f);
    f.retTy = tyOf(f.ret) || "any";
  }
  // Two passes so functions used before their definition get a return type.
  for (let pass = 0; pass < 2; pass++) {
    for (const f of prog.fns) {
      const env = new Map(f.params.map((p) => [p.name, tyOf(p.ty) || "any"]));
      const t = expr(f.body, env);
      if (!f.ret) f.retTy = f.name === "main" ? "unit" : t;
    }
  }
  return prog;

  function expr(e, env) {
    e.ty = infer(e, env);
    return e.ty;
  }
  function infer(e, env) {
    switch (e.k) {
      case "num": return e.float ? "float" : "int";
      case "str": return "str";
      case "bool": return "bool";
      case "array": e.items.forEach((x) => expr(x, env)); return "arr";
      case "record": e.fields.forEach((f) => expr(f.value, env)); return "rec";
      case "name":
        if (env.has(e.name)) return env.get(e.name);
        if (fns.has(e.name) || BUILTINS[e.name]) return "fn";
        throw undef(e.name, [...env.keys()], e.at, e.col);
      case "block": {
        const inner = new Map(env);
        for (const s of e.stmts) {
          const t = expr(s.value, inner);
          inner.set(s.name, tyOf(s.ty) || t);
        }
        return expr(e.value, inner);
      }
      case "lambda": {
        const inner = new Map(env);
        e.params.forEach((p) => inner.set(p.name, tyOf(p.ty) || "any"));
        expr(e.body, inner);
        return "fn";
      }
      case "if": {
        expr(e.c, env);
        const a = expr(e.a, env), b = expr(e.b, env);
        return a === b ? a : num(a) && num(b) ? "float" : "any";
      }
      case "un": {
        const a = expr(e.a, env);
        return e.op === "not" ? "bool" : a;
      }
      case "bin": {
        const a = expr(e.a, env), b = expr(e.b, env);
        if (["==", "!=", "<", "<=", ">", ">=", "and", "or"].includes(e.op)) return "bool";
        if (e.op === "++") return a === "str" || b === "str" ? "str" : "arr";
        if (a === "int" && b === "int") return "int";
        if (num(a) && num(b)) return "float";
        if (a === "float" || b === "float") return "float";
        if (a === "int" || b === "int") return e.op === "/" ? "any" : "any";
        return "any";
      }
      case "field": expr(e.a, env); return "any";
      case "index": expr(e.a, env); expr(e.index, env); return "any";
      case "call": {
        e.args.forEach((x) => expr(x, env));
        if (e.fn.k === "name" && !env.has(e.fn.name)) {
          const b = BUILTINS[e.fn.name];
          const f = fns.get(e.fn.name);
          if (!b && !f) throw undef(e.fn.name, [...env.keys()], e.at, e.fn.col);
          const n = b ? b.n : f.params.length;
          if (e.args.length !== n) throw new RosettaError(`'${e.fn.name}' takes ${n} argument${n === 1 ? "" : "s"}, got ${e.args.length}`, e.at, e.fn.col);
          e.fn.ty = "fn";
          if (b) {
            if (["abs", "min", "max"].includes(e.fn.name)) return e.args.every((x) => x.ty === "int") ? "int" : e.args.some((x) => x.ty === "float") ? "float" : "any";
            return b.ty;
          }
          return f.retTy;
        }
        expr(e.fn, env);
        return "any";
      }
    }
    throw new RosettaError(`unknown node ${e.k}`, e.at);
  }
}
