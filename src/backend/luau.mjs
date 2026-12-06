// Luau backend. Arrays are 1-based tables (Rosetta indexes from 0), records
// keep their field order in a metatable so printing matches every target.
import { BUILTINS } from "../check.mjs";

const RESERVED = new Set(("and break do else elseif end false for function if in local nil not or repeat return then true until while continue type typeof export self game workspace script").split(" "));
const id = (n) => (RESERVED.has(n) || n.startsWith("rt_") ? n + "_" : n);

export const PRELUDE = `local rt_order = setmetatable({}, {__mode = "k"})
local function rt_rec(keys, t) rt_order[t] = keys; return t end
local function rt_isarr(v) return rt_order[v] == nil end
local function rt_fl(v)
	if v ~= v then return "NaN" end
	if v == math.huge then return "Infinity" elseif v == -math.huge then return "-Infinity" end
	local s
	for p = 1, 17 do s = string.format("%." .. p .. "g", v); if tonumber(s) == v then break end end
	s = s:gsub("e%+0*", "e+"):gsub("e%-0*", "e-")
	return s
end
local function rt_show(v, top)
	local t = typeof(v)
	if t == "number" then
		if v == math.floor(v) and math.abs(v) < 2^53 then return string.format("%d", v) end
		return rt_fl(v)
	elseif t == "string" then
		if top then return v end
		return '"' .. v:gsub('[\\\\"]', "\\\\%0"):gsub("\\n", "\\\\n") .. '"'
	elseif t == "boolean" then return tostring(v)
	elseif t == "table" then
		local parts = {}
		local keys = rt_order[v]
		if keys then
			for _, k in keys do table.insert(parts, k .. ": " .. rt_show(v[k])) end
			return "{" .. table.concat(parts, ", ") .. "}"
		end
		for _, x in v do table.insert(parts, rt_show(x)) end
		return "[" .. table.concat(parts, ", ") .. "]"
	end
	return tostring(v)
end
local function rt_flt(v)
	if v == math.floor(v) and math.abs(v) < 1e16 then return string.format("%d", v) .. ".0" end
	return rt_fl(v)
end
local function rt_cat(a, b)
	if typeof(a) == "string" then return a .. rt_show(b, true) end
	local r = table.clone(a)
	table.move(b, 1, #b, #r + 1, r)
	return r
end
local rt_b = {
	str = function(v) return rt_show(v, true) end,
	len = function(v) if typeof(v) == "string" then return #v end return #v end,
	range = function(n) local r = table.create(n) for i = 1, n do r[i] = i - 1 end return r end,
	map = function(a, f) local r = table.create(#a) for i, x in a do r[i] = f(x) end return r end,
	filter = function(a, f) local r = {} for _, x in a do if f(x) then table.insert(r, x) end end return r end,
	fold = function(a, z, f) local s = z for _, x in a do s = f(s, x) end return s end,
	sum = function(a) local s = 0 for _, x in a do s += x end return s end,
	concat = function(a) local r = {} for _, xs in a do table.move(xs, 1, #xs, #r + 1, r) end return r end,
	float = function(v) return v end,
	int = function(v) return if v < 0 then math.ceil(v) else math.floor(v) end,
	sqrt = math.sqrt, sin = math.sin, cos = math.cos, abs = math.abs, min = math.min, max = math.max, floor = math.floor,
	atan2 = function(y, x) return math.atan2(y, x) end,
	hypot = function(a, b) return math.sqrt(a * a + b * b) end,
	pi = function() return math.pi end,
}`;

export function emitLuau(prog, { sink = "print", entry = "main", module = false } = {}) {
  const names = prog.fns.map((f) => id(f.name));
  const out = [PRELUDE, `local rt_sink = ${sink}`, `local function rt_print(v, t) rt_sink(if t == "float" then rt_flt(v) else rt_show(v, true)) end`];
  if (names.length) out.push(`local ${names.join(", ")}`);
  for (const f of prog.fns) out.push(`${id(f.name)} = function(${f.params.map((p) => id(p.name)).join(", ")})\n${fnBody(f.body, "\t")}\nend`);
  if (module) out.push(`return {${names.map((n) => `${n} = ${n}`).join(", ")}}`);
  else if (prog.fns.some((f) => f.name === entry)) out.push(`${id(entry)}()`);
  return out.join("\n") + "\n";
}

function fnBody(b, ind) {
  if (b.k !== "block") return `${ind}return ${ex(b)}`;
  return b.stmts.map((s) => (s.k === "let" ? `${ind}local ${id(s.name)} = ${ex(s.value)}\n` : `${ind}${s.value.k === "call" ? "" : "local _ = "}${ex(s.value)}\n`)).join("") + `${ind}return ${ex(b.value)}`;
}

function ex(e) {
  switch (e.k) {
    case "num": return e.v;
    case "str": return JSON.stringify(e.v);
    case "bool": return String(e.v);
    case "name": return e.ty === "fn" && e.name in BUILTINS && e.name !== "print" ? `rt_b.${e.name}` : id(e.name);
    case "array": return `{${e.items.map(ex).join(", ")}}`;
    case "record": return `rt_rec({${e.fields.map((f) => JSON.stringify(f.name)).join(", ")}}, {${e.fields.map((f) => `${id(f.name)} = ${ex(f.value)}`).join(", ")}})`;
    case "block": return `(function()\n${fnBody(e, "\t")}\nend)()`;
    case "lambda": return `function(${e.params.map((p) => id(p.name)).join(", ")}) return ${ex(e.body)} end`;
    case "if": return `(if ${ex(e.c)} then ${ex(e.a)} else ${ex(e.b)})`;
    case "un": return e.op === "not" ? `(not ${ex(e.a)})` : `(-${ex(e.a)})`;
    case "field": return `${ex(e.a)}.${id(e.name)}`;
    case "index": return `${ex(e.a)}[${ex(e.index)} + 1]`;
    case "bin": {
      const a = ex(e.a), b = ex(e.b);
      if (e.op === "/" && e.ty === "int") return `(${a} // ${b})`;
      if (e.op === "++") return `rt_cat(${a}, ${b})`;
      const op = { "!=": "~=" }[e.op] || e.op;
      return `(${a} ${op} ${b})`;
    }
    case "call": {
      if (e.fn.k === "name" && e.fn.name === "print" && e.fn.ty === "fn") return `rt_print(${ex(e.args[0])}, ${JSON.stringify(e.args[0].ty)})`;
      return `${ex(e.fn)}(${e.args.map(ex).join(", ")})`;
    }
  }
  throw new Error(`luau: unknown node ${e.k}`);
}
