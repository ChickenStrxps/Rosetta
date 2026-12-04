# Rosetta design

Rosetta is a small language that coding agents write once and compile to
Luau, JavaScript, Java, Elixir and x86-64 assembly. This page fixes the
ideas that every milestone builds on. Change it with the same care as code.

## Why

Agents spend most of their effort on the parts of code that are not the
idea: target syntax, boilerplate, the same loop written five ways, and
checking that it all still agrees. Rosetta aims at that cost.

- **Lower complexity for the writer.** One canonical way to say each thing,
  so an agent makes fewer choices and a reviewer reads less.
- **More power underneath.** Arrays, vectors and matrices are built in, and
  whole-array expressions fuse into tight loops for each target.
- **Proof, not promise.** Every claim about Rosetta is a test in the
  conformance suite that runs on all five targets.

## Principles

1. **One canonical form.** The formatter defines the only accepted layout.
   Two programs that mean the same thing should look the same.
2. **Readable by people and models.** Plain words, short names, no private
   symbols. Agents learned from human code; dense private notation makes
   them less accurate, costs more tokens and cannot be reviewed.
3. **Dense in meaning, not in characters.** Compression comes from
   abstractions (`map`, `fold`, matrix operations, pattern matching), never
   from cryptic syntax.
4. **Explicit effects.** Pure by default. Mutation lives in `var` cells and
   arrays marked `mut`; I/O goes through a small standard interface. This
   lowers cleanly to Elixir (immutable) and to assembly (no hidden runtime).
5. **Small, typed core.** Every surface feature lowers to a typed core IR
   with a handful of node kinds. Backends only see the core.
6. **Targets are equals.** No target is the reference implementation. The
   conformance suite is.

## Shape of the language

```rosetta
-- integers, floats, bools, strings, arrays, records, tagged unions
type Shape = Circle(r: f64) | Rect(w: f64, h: f64)

fn area(s: Shape) -> f64 =
  match s
    Circle(r) -> 3.141592653589793 * r * r
    Rect(w, h) -> w * h

fn main() =
  let shapes = [Circle(1.0), Rect(2.0, 3.0)]
  print(sum(map(shapes, area)))
```

Matrices are values with a known shape:

```rosetta
let m: mat[3, 3] = rotate_y(0.5)
let pts: mat[n, 3] = load_points()
let moved = pts * transpose(m) + [0.0, 1.0, 0.0]   -- fuses into one loop
```

## Pipeline

```
source -> lexer -> parser -> AST -> names + types -> core IR
       -> fusion and simple optimisations -> backend -> target source
```

- **Core IR:** typed, expression-based, with `let`, `fn`, `call`, `if`,
  `match`, `loop`, `array`, `record`, `prim` and explicit `cell` reads and
  writes. Each node carries its type and source span.
- **Backends:** each turns core IR into readable target source. Luau may use
  `vector` and `buffer`; JavaScript uses typed arrays for numeric arrays;
  Java uses primitive arrays; Elixir uses tuples and recursion; assembly
  uses an arena and a tiny runtime written in Rosetta-generated assembly.
- **Runtime:** each target gets the smallest runtime needed (print, arrays,
  strings), kept in `runtime/<target>/` and tested on its own.

## Measures

Every hill-climb step moves at least one of these, and the suite records
them in `docs/metrics.json` on each run.

| Measure | Meaning |
| --- | --- |
| Conformance | Programs in `conformance/` that compile and print the expected output, per target |
| Token ratio | Tokens of Rosetta source divided by tokens of the hand-written reference in each target, using one fixed tokenizer |
| Agent success | Share of held-out tasks a fresh agent solves in Rosetta on the first pass, against the same tasks in the target directly |
| Compile time | Milliseconds to compile the whole suite |
| Run time | Benchmark programs, Rosetta output against the hand-written reference |

## Limits

- No garbage collector in the assembly target at first: it uses an arena
  freed at exit. Programs that need more stay out of the assembly suite
  until a later milestone adds one.
- No concurrency model yet. Elixir processes and JavaScript async come
  after the core is stable.
- Integer overflow behaviour is defined (wrapping 64-bit) and every backend
  must match it, which costs some speed on Luau and JavaScript.
