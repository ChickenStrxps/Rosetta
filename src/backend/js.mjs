// JavaScript backend. Output is plain script (no imports) so it runs in Node,
// in a browser from file://, or inside the BrickedAndLayered car viewer.
const RESERVED = new Set(("break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await arguments eval undefined NaN Infinity").split(" "));
const id = (n) => (RESERVED.has(n) || n.startsWith("$") ? n + "_" : n);

export const PRELUDE = `const $fl=(v)=>{let s=String(v);return /^-?\\d+$/.test(s)?s+".0":s};
const $show=(v,top)=>typeof v==="number"?(Number.isInteger(v)?String(v):String(v)):typeof v==="string"?(top?v:JSON.stringify(v)):typeof v==="boolean"?String(v):Array.isArray(v)?"["+v.map(x=>$show(x)).join(", ")+"]":v&&typeof v==="object"?"{"+Object.keys(v).map(k=>k+": "+$show(v[k])).join(", ")+"}":String(v);
const $cat=(a,b)=>typeof a==="string"?a+$show(b,true):a.concat(b);
const $idiv=(a,b)=>Math.floor(a/b),$imod=(a,b)=>((a%b)+b)%b;
const $b={str:(v)=>$show(v,true),len:(v)=>v.length,range:(n)=>Array.from({length:n},(_,i)=>i),map:(a,f)=>a.map((x)=>f(x)),filter:(a,f)=>a.filter((x)=>f(x)),
fold:(a,z,f)=>a.reduce((s,x)=>f(s,x),z),sum:(a)=>a.reduce((s,x)=>s+x,0),concat:(a)=>[].concat(...a),float:(v)=>v,int:(v)=>Math.trunc(v),
sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,atan2:Math.atan2,hypot:Math.hypot,abs:Math.abs,min:Math.min,max:Math.max,floor:Math.floor,pi:()=>Math.PI};`;

export function emitJs(prog, { out = "console.log", entry = "main", wrap = null } = {}) {
  const lines = [PRELUDE, `const $out=${out};`, `const $print=(v,t)=>$out(t==="float"?$fl(v):$show(v,true));`];
  for (const f of prog.fns) lines.push(`function ${id(f.name)}(${f.params.map((p) => id(p.name)).join(",")}){${fnBody(f.body)}}`);
  if (wrap) lines.push(wrap);
  else if (prog.fns.some((f) => f.name === entry)) lines.push(`${id(entry)}();`);
  return `(()=>{\n${lines.join("\n")}\n})();\n`;
}

function fnBody(b) {
  if (b.k !== "block") return `return ${ex(b)};`;
  return b.stmts.map((s) => s.k === "let" ? `const ${id(s.name)}=${ex(s.value)};` : `${ex(s.value)};`).join("") + `return ${ex(b.value)};`;
}

function ex(e) {
  switch (e.k) {
    case "num": return e.v;
    case "str": return JSON.stringify(e.v);
    case "bool": return String(e.v);
    case "name": return e.ty === "fn" && !RESERVED.has(e.name) && isBuiltin(e.name) ? `$b.${e.name}` : id(e.name);
    case "array": return `[${e.items.map(ex).join(",")}]`;
    case "record": return `({${e.fields.map((f) => `${id(f.name)}:${ex(f.value)}`).join(",")}})`;
    case "block": return `(()=>{${fnBody(e)}})()`;
    case "lambda": return `((${e.params.map((p) => id(p.name)).join(",")})=>${ex(e.body)})`;
    case "if": return `(${ex(e.c)}?${ex(e.a)}:${ex(e.b)})`;
    case "un": return e.op === "not" ? `(!${ex(e.a)})` : `(-${ex(e.a)})`;
    case "field": return `${ex(e.a)}.${id(e.name)}`;
    case "index": return `${ex(e.a)}[${ex(e.index)}]`;
    case "bin": {
      const a = ex(e.a), b = ex(e.b);
      if (e.op === "/" && e.ty === "int") return `$idiv(${a},${b})`;
      if (e.op === "%" && e.ty === "int") return `$imod(${a},${b})`;
      if (e.op === "++") return `$cat(${a},${b})`;
      const op = { "==": "===", "!=": "!==", and: "&&", or: "||" }[e.op] || e.op;
      return `(${a}${op}${b})`;
    }
    case "call": {
      if (e.fn.k === "name" && e.fn.name === "print" && e.fn.ty === "fn") return `$print(${ex(e.args[0])},${JSON.stringify(e.args[0].ty)})`;
      return `${ex(e.fn)}(${e.args.map(ex).join(",")})`;
    }
  }
  throw new Error(`js: unknown node ${e.k}`);
}

import { BUILTINS } from "../check.mjs";
const isBuiltin = (n) => n in BUILTINS && n !== "print";
