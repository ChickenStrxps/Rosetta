<p align="center">
  <img src="docs/assets/card.gif" alt="Rosetta: a Rosetta function on the right flows through a core IR into five target languages, Luau, JavaScript, Java, Elixir and x86-64 assembly, which light up in turn" width="1000">
</p>

# Rosetta

Rosetta is a small, typed language made for coding agents. You write a
program once and compile it to **Luau, JavaScript, Java, Elixir and x86-64
assembly**. One shared conformance suite decides what every program means,
so all five outputs agree.

> **Status:** early. A first slice compiles functions, `let`, `if`, lambdas,
> arrays and records to JavaScript and Luau, and the agreement table checks
> every conformance program on both. Java, Elixir and assembly come later;
> see [docs/ROADMAP.md](docs/ROADMAP.md).
>
> ```sh
> node bin/rosetta.mjs build program.rsa --js out.js --luau out.luau
> node tools/agree.mjs   # every program x every target
> ```

## Why

Most of an agent's effort goes into the parts of code that are not the idea:
target syntax, boilerplate, and the same loop written five ways. Rosetta
cuts that down.

- **One canonical form.** One way to write each thing, so programs are
  short, predictable and easy to review.
- **Readable.** Plain words, no private symbols. People and models read it
  the same way.
- **Powerful underneath.** Arrays, vectors and matrices are built in, and
  whole-array expressions fuse into tight loops on every target.
- **Measured.** Every claim is a test. The project tracks conformance per
  target, token count against hand-written code, and how often a fresh agent
  solves a task on the first try.

## A taste

```rosetta
type Shape = Circle(r: f64) | Rect(w: f64, h: f64)

fn area(s: Shape) -> f64 =
  match s
    Circle(r) -> 3.141592653589793 * r * r
    Rect(w, h) -> w * h

fn main() =
  print(sum(map([Circle(1.0), Rect(2.0, 3.0)], area)))
```

## Documents

- [Design](docs/DESIGN.md): principles, the language's shape, the pipeline
  and the measures.
- [Roadmap](docs/ROADMAP.md): the step-by-step plan, with a check for every
  step.
- [Conformance suite](conformance/README.md): the programs that define the
  language.
- [Development](docs/DEVELOPMENT.md): checks, toolchains and maintenance.

## Limitations

- No compiler yet: milestone M1 builds the front end.
- The assembly target starts with Linux x86-64, integers, arrays and an
  arena; strings, closures and a collector come later.
- No concurrency model before version 0.1.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md), pick an
open step from the roadmap, and run `bash tools/ci_checks.sh` before you
push. Card stills: [card](docs/assets/card.png), [strip](docs/assets/strip.png).

<p align="center"><img src="docs/assets/strip.gif" alt="Rosetta strip: five target boxes for Luau, JavaScript, Java, Elixir and x86-64 assembly glow in turn" width="1000"></p>
