// Lexer and parser for the first Rosetta slice: functions, let, if, lambdas,
// arrays, records, field and index access, and the usual operators.
// The AST is plain objects: {k: kind, ...fields, at: line}.

export class RosettaError extends Error {
  constructor(msg, line, col) { super(line ? `line ${line}: ${msg}` : msg); this.line = line; this.col = col; this.bare = msg; }
}

// file:line:col, the source line and a caret under the column.
export function formatError(e, src, file = "<input>") {
  if (!(e instanceof RosettaError) || !e.line) return e.message;
  const text = src.replace(/\r/g, "").split("\n")[e.line - 1] ?? "";
  const col = e.col || (text.match(/^ */)[0].length + 1);
  return `${file}:${e.line}:${col}: ${e.bare}\n  ${text}\n  ${" ".repeat(col - 1)}^`;
}

// Closest known name within two edits, for "did you mean" hints.
export function nearest(name, names) {
  let best = null, bd = 3;
  for (const n of names) {
    if (Math.abs(n.length - name.length) >= bd) continue;
    const d = Array.from({ length: name.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n.length; j++) d[0][j] = j;
    for (let i = 1; i <= name.length; i++) for (let j = 1; j <= n.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (name[i - 1] === n[j - 1] ? 0 : 1));
    if (d[name.length][n.length] < bd) { bd = d[name.length][n.length]; best = n; }
  }
  return best;
}

const KEYWORDS = new Set(["fn", "let", "if", "then", "else", "true", "false", "and", "or", "not", "type"]);
const OPS = ["->", "==", "!=", "<=", ">=", "++", "+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", "{", "}", ",", ":", "."];

export function lex(src) {
  const toks = [];
  const indents = [0];
  let depth = 0;
  const open = [];
  const lines = src.replace(/\r/g, "").split("\n");
  lines.forEach((raw, i) => {
    const line = i + 1;
    const code = stripComment(raw);
    if (!code.trim()) return;
    if (/\t/.test(raw.match(/^\s*/)[0])) throw new RosettaError("indent with spaces, not tabs", line, 1);
    // A line that starts with a binary operator continues the previous line.
    const cont = /^\s*(\+\+|\+|\*|\/|and\b|or\b)/.test(code);
    if (depth === 0 && !cont) {
      const ind = code.match(/^ */)[0].length;
      if (ind > indents.at(-1)) { indents.push(ind); toks.push({ t: "indent", line }); }
      else {
        while (ind < indents.at(-1)) { indents.pop(); toks.push({ t: "dedent", line }); }
        if (ind !== indents.at(-1)) throw new RosettaError("indentation does not match any outer block", line);
        if (toks.length && toks.at(-1).t !== "dedent") toks.push({ t: "nl", line });
        else if (toks.length) toks.push({ t: "nl", line });
      }
    }
    let p = 0;
    while (p < code.length) {
      const c = code[p];
      if (c === " ") { p++; continue; }
      const num = code.slice(p).match(/^\d+(\.\d+)?([eE][+-]?\d+)?/);
      if (num) { toks.push({ t: "num", v: num[0], float: /[.eE]/.test(num[0]), line, col: p + 1 }); p += num[0].length; continue; }
      if (c === "\"") {
        let s = "", q = p + 1;
        while (q < code.length && code[q] !== "\"") {
          if (code[q] === "\\") { const e = code[q + 1]; s += e === "n" ? "\n" : e === "t" ? "\t" : e; q += 2; }
          else s += code[q++];
        }
        if (q >= code.length) throw new RosettaError("string is missing its closing quote", line, p + 1);
        toks.push({ t: "str", v: s, line, col: p + 1 }); p = q + 1; continue;
      }
      const id = code.slice(p).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (id) { toks.push({ t: KEYWORDS.has(id[0]) ? id[0] : "id", v: id[0], line, col: p + 1 }); p += id[0].length; continue; }
      const op = OPS.find((o) => code.startsWith(o, p));
      if (!op) throw new RosettaError(`unexpected character '${c}'`, line, p + 1);
      if ("([{".includes(op)) { depth++; open.push({ op, line, col: p + 1 }); }
      if (")]}".includes(op)) {
        const o = open.pop();
        if (!o) throw new RosettaError(`'${op}' has no opening bracket`, line, p + 1);
        if ("([{"[")]}".indexOf(op)] !== o.op) throw new RosettaError(`'${op}' does not match '${o.op}' opened on line ${o.line}`, line, p + 1);
        depth = Math.max(0, depth - 1);
      }
      toks.push({ t: op, line, col: p + 1 }); p += op.length;
    }
  });
  if (open.length) { const o = open.at(-1); throw new RosettaError(`'${o.op}' is never closed`, o.line, o.col); }
  while (indents.length > 1) { indents.pop(); toks.push({ t: "dedent", line: lines.length }); }
  toks.push({ t: "eof", line: lines.length });
  return toks;
}

function stripComment(s) {
  let q = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\"" && s[i - 1] !== "\\") q = !q;
    if (!q && s[i] === "-" && s[i + 1] === "-") return s.slice(0, i);
  }
  return s;
}

const PREC = { or: 1, and: 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "++": 5, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };

export function parse(src) {
  const toks = lex(src);
  let i = 0;
  const peek = (o = 0) => toks[i + o];
  const at = (t) => toks[i].t === t;
  const eat = (t) => {
    if (toks[i].t !== t) throw new RosettaError(`expected '${t}' but found '${toks[i].v ?? toks[i].t}'`, toks[i].line, toks[i].col);
    return toks[i++];
  };
  const skipNl = () => { while (at("nl")) i++; };

  function type() {
    const name = eat("id").v;
    if (at("[")) { i++; const args = [type()]; while (at(",")) { i++; args.push(at("num") ? eat("num").v : type()); } eat("]"); return { name, args }; }
    return { name };
  }
  function params() {
    eat("(");
    const ps = [];
    while (!at(")")) {
      const name = eat("id").v;
      let ty = null;
      if (at(":")) { i++; ty = type(); }
      ps.push({ name, ty });
      if (!at(")")) eat(",");
    }
    eat(")");
    return ps;
  }
  function body() {
    if (at("indent")) {
      i++;
      const stmts = [];
      for (;;) {
        skipNl();
        if (at("dedent")) { i++; break; }
        if (at("let")) {
          const line = eat("let").line;
          const name = eat("id").v;
          let ty = null;
          if (at(":")) { i++; ty = type(); }
          eat("=");
          stmts.push({ k: "let", name, ty, value: body(), at: line });
        } else stmts.push({ k: "expr", value: expr(), at: peek().line });
        if (!at("nl") && !at("dedent")) throw new RosettaError("one statement per line", peek().line);
      }
      const last = stmts.at(-1);
      if (!last || last.k !== "expr") throw new RosettaError("a block must end with an expression", peek(-1).line);
      return { k: "block", stmts: stmts.slice(0, -1), value: last.value, at: last.at };
    }
    return expr();
  }
  function expr(min = 0) {
    let left = unary();
    for (;;) {
      const t = peek().t;
      const p = PREC[t];
      if (!p || p <= min) break;
      const line = peek().line;
      i++;
      left = { k: "bin", op: t, a: left, b: expr(p), at: line };
    }
    return left;
  }
  function unary() {
    if (at("-")) { const line = eat("-").line; return { k: "un", op: "-", a: unary(), at: line }; }
    if (at("not")) { const line = eat("not").line; return { k: "un", op: "not", a: unary(), at: line }; }
    return postfix(atom());
  }
  function postfix(e) {
    for (;;) {
      if (at("(")) {
        const line = eat("(").line;
        const args = [];
        while (!at(")")) { args.push(expr()); if (!at(")")) eat(","); }
        eat(")");
        e = { k: "call", fn: e, args, at: line };
      } else if (at("[")) { const line = eat("[").line; const index = expr(); eat("]"); e = { k: "index", a: e, index, at: line }; }
      else if (at(".")) { const line = eat(".").line; e = { k: "field", a: e, name: eat("id").v, at: line }; }
      else return e;
    }
  }
  function atom() {
    const tk = peek();
    switch (tk.t) {
      case "num": i++; return { k: "num", v: tk.v, float: tk.float, at: tk.line };
      case "str": i++; return { k: "str", v: tk.v, at: tk.line };
      case "true": case "false": i++; return { k: "bool", v: tk.t === "true", at: tk.line };
      case "id": i++; return { k: "name", name: tk.v, at: tk.line, col: tk.col };
      case "(": { i++; const e = expr(); eat(")"); return e; }
      case "[": {
        i++;
        const items = [];
        while (!at("]")) { items.push(expr()); if (!at("]")) eat(","); }
        eat("]");
        return { k: "array", items, at: tk.line };
      }
      case "{": {
        i++;
        const fields = [];
        while (!at("}")) { const name = eat("id").v; eat(":"); fields.push({ name, value: expr() }); if (!at("}")) eat(","); }
        eat("}");
        return { k: "record", fields, at: tk.line };
      }
      case "if": {
        i++;
        const c = expr(); eat("then"); const a = expr(); eat("else"); const b = expr();
        return { k: "if", c, a, b, at: tk.line };
      }
      case "fn": {
        i++;
        const ps = params();
        eat("=");
        return { k: "lambda", params: ps, body: expr(), at: tk.line };
      }
      default:
        throw new RosettaError(`expected an expression but found '${tk.v ?? tk.t}'`, tk.line, tk.col);
    }
  }

  const fns = [];
  skipNl();
  while (!at("eof")) {
    const line = eat("fn").line;
    const name = eat("id").v;
    const ps = params();
    let ret = null;
    if (at("->")) { i++; ret = type(); }
    eat("=");
    fns.push({ k: "fn", name, params: ps, ret, body: body(), at: line });
    skipNl();
  }
  return { k: "program", fns };
}
