# Rosetta roadmap

Rosetta grows by hill climbing: one small, measured step at a time, kept
only when a measure improves and nothing else gets worse. This page is the
climb. Each milestone lists its steps, the check that proves each one, and
the gate that must pass before the next milestone starts.

## How to climb

1. **Pick the top open step** in the current milestone. Read its check
   before writing code. The check is the finish line; never weaken it to
   pass. If the check is wrong, fix the check in its own commit and say why.
2. **Measure first.** Run `bash tools/ci_checks.sh` and note the numbers in
   `docs/metrics.json` (conformance per target, token ratio, compile time).
3. **Change one thing.** One step per commit or pull request.
4. **Measure again.** Keep the change only if its target measure improved
   and no other measure regressed. Otherwise revert it and record why in the
   step's notes on its issue.
5. **Test an unseen case.** Every step adds at least one conformance program
   it was not written against, so the climb does not overfit the suite.
6. **Record.** Tick the step, update `docs/metrics.json`, and write any
   lesson worth keeping into the issue before closing it.

Stop and ask in the issue when a step needs a change to `docs/DESIGN.md`,
the core IR, the integer or float semantics, or the measures themselves.

## Measures

| Id | Measure | Target by M10 |
| --- | --- | --- |
| C | Conformance programs passing, per target | 100% on JS, Luau, Java, Elixir; 100% of the asm subset |
| T | Token ratio, Rosetta / hand-written reference, median over the suite | 0.45 or lower |
| A | First-pass agent success on held-out tasks, Rosetta minus direct target | +15 points or better |
| K | Compile time for the full suite | under 2 s |
| R | Run time of benchmarks against the hand-written reference | within 1.5x on every target |
| G | Agreement check time: fully cached / cold, whole suite, all targets | under 50 ms / under 2 s |

## M0. Foundations

The repository, checks and the finish line, before any compiler code.

- [ ] 0.1 Conformance format: `conformance/<nn>-<name>/main.rsa` with
      `expected.txt`. Check: `tests/conformance-format.test.mjs` passes.
- [ ] 0.2 Write the first 20 conformance programs, covering every feature in
      M1 to M3, each with expected output computed by hand and reviewed.
      Check: the format test sees 20 programs.
- [ ] 0.3 Hand-written references for each program in all five targets under
      `conformance/<nn>-<name>/ref/`. Check: each reference runs and matches
      `expected.txt` where its toolchain is installed.
- [ ] 0.4 Token measure: `tools/tokens.mjs` counts tokens with one pinned,
      vendored tokenizer and writes `T` per program. Check: unit test on
      fixed strings.
- [ ] 0.5 Metrics file and history: `docs/metrics.json` written by
      `tools/ci_checks.sh`. Check: CI uploads it as an artifact.

**Gate:** 20 programs with references, `T` baseline recorded.

## M1. Front end

- [ ] 1.1 Lexer with spans and layout (indentation) tokens. Check: golden
      token tests, including error positions.
- [ ] 1.2 Parser to AST for literals, `let`, `fn`, calls, operators,
      `if`, blocks. Check: round-trip tests (parse, print, parse equal).
- [ ] 1.3 Formatter: the one canonical layout. Check: every conformance
      program is already formatted (`fmt --check`), and formatting is
      idempotent.
- [ ] 1.4 Error messages that name the fix, with the source line. Check:
      golden error tests; each message under 120 characters.
- [ ] 1.5 Records, tagged unions and `match` in the parser. Check: round
      trip over all programs.

**Gate:** all 20 programs parse and are canonical.

## M2. Types and core IR

- [ ] 2.1 Name resolution with scopes and shadowing rules. Check: golden
      tests for unbound and duplicate names.
- [ ] 2.2 Type inference (Hindley–Milner without polymorphic recursion) for
      `i64`, `f64`, `bool`, `str`, arrays, records, unions, functions.
      Check: inferred types for every program match `types.txt` goldens.
- [ ] 2.3 Exhaustive `match` checking. Check: missing cases are errors.
- [ ] 2.4 Lowering to core IR. Check: an IR interpreter in
      `src/ir/eval.mjs` runs every program and matches `expected.txt`.
      This interpreter is a test tool, not a target.
- [ ] 2.5 Effects: `var` cells, `mut` arrays and `print` marked in types.
      Check: a pure function that writes a cell is a type error.

**Gate:** IR interpreter passes 20 of 20.

## M3. All five backends, first light

Every backend reaches the same small subset at the same time, so no target
becomes the hidden reference.

- [ ] 3.1 JavaScript backend (ESM, `BigInt`-free wrapping arithmetic via
      `Math.imul` and splitting). Check: C(js) on the M3 subset.
- [ ] 3.2 Luau backend (strict mode, `buffer` for numeric arrays). Check:
      C(luau) using the pinned `luau` CLI.
- [ ] 3.3 Java backend (one class per program, primitive arrays, records
      for records, sealed interfaces for unions). Check: C(java) on JDK 21.
- [ ] 3.4 Elixir backend (tuples, pattern matching, recursion for loops,
      process dictionary never used). Check: C(elixir).
- [ ] 3.5 x86-64 assembly backend (NASM, System V, Linux syscalls, an arena,
      integers and arrays first). Check: C(asm) on its subset, built with
      `nasm` and `ld` in CI.
- [ ] 3.6 Shared runtime tests: `print` of every value kind formats the
      same on all five targets. Check: `conformance/0x-print-*`.

**Gate:** each target passes every program in its subset; `T` recorded for
all five.

## M4. Conformance growth

- [ ] 4.1 Grow the suite to 60 programs: strings, closures, recursion,
      sorting, maps, error handling with `Result`.
- [ ] 4.2 Integer semantics tests at the edges (wrap, divide by zero is an
      error value, shifts). Check: all five targets agree.
- [ ] 4.3 Float formatting identical everywhere (shortest round-trip).
      Check: `conformance/*-float-*` on all targets.
- [ ] 4.4 Agreement table: `tools/agree.mjs` fills a table of programs ×
      targets (IR interpreter included) with a 64-bit hash of each
      program's printed output. Every row must hold one value; a split row
      names the targets that disagree and prints the first differing line.
      Built for speed:
      - **One process per target, not per program.** All programs are
        batched into one JVM, one BEAM, one Luau and one Node run, so
        start-up (often 0.3–1 s for the JVM and BEAM) is paid once.
      - **Hashes stream back** as a flat typed array; comparing a row is one
        integer compare per target, with no text kept unless a row splits.
      - **Cache by content.** Each cell is keyed by the program's core IR
        hash plus the backend's version hash. Unchanged cells are never
        rerun, so a typical edit reruns only the rows it touched.
      Check: a planted wrong result in one target is reported on the right
      row. Budget, measured and recorded in `docs/metrics.json` as `G`:
      under 50 ms for a fully cached suite, under 2 s for a cold run of
      the whole suite on all targets.
- [ ] 4.5 Fuzzer on the table: generate random well-typed programs from a
      seed, add them as rows, and shrink any split row to the smallest
      program that still splits. Check: a planted backend bug is found and
      shrunk to under 10 lines. Budget: 500 programs on every push in
      under 10 s, 10,000 nightly.

**Gate:** 60 programs, C at 100% on JS, Luau, Java, Elixir.

## M5. Arrays, vectors and matrices

Matrices get their own tests before any matrix code is written. Matrix maths
can check itself: known identities turn one result into many cheap checks,
so the finish line is numbers checked against numbers, not hand-typed output.

- [ ] 5.0 Matrix self-tests in `conformance/mat/`, written first. Each test
      builds random matrices from a fixed seed and checks identities with
      a stated tolerance, printing only `ok` or the first failing case:
      - `A * I = A`, `transpose(transpose(A)) = A`,
        `transpose(A * B) = transpose(B) * transpose(A)`
      - `(A * B) * C = (A * (B * C))` within 1e-9 relative
      - `A + B = B + A`, `k * (A + B) = k * A + k * B`
      - a rotation `R` gives `R * transpose(R) = I` and keeps vector length
      - `dot(a, b) = sum(a * b)`, and fused and unfused forms agree exactly
      - Freivalds check: for `C = A * B`, a random vector `x` gives
        `A * (B * x) = C * x`. This costs O(n²) instead of O(n³), so large
        products are verified quickly, repeated with 3 vectors.
      Check: each test fails on a deliberately wrong reference (swapped
      operands, a transposed result, an off-by-one row) before any backend
      exists, which proves the test can catch errors.
- [ ] 5.0b Matrix rows in the agreement table (4.4): every 5.0 test and
      matrix benchmark is a row, so all five targets are compared on every
      run within the same cached budget. Check: a planted rounding
      difference in one target splits the right row.
- [ ] 5.1 `vec[n]` and `mat[r, c]` types with shapes checked at compile
      time where known. Check: shape mismatch is a compile error.
- [ ] 5.2 Whole-array expressions (`a + b`, `a * 2.0`, `map`, `fold`,
      `sum`, `dot`, `transpose`, matrix product). Check: conformance.
- [ ] 5.3 Fusion: chains of element-wise operations compile to one loop
      with no temporary arrays. Check: IR test counts loops and
      allocations; R improves on the matrix benchmarks.
- [ ] 5.4 Target fast paths: Luau `vector` for `vec[3]`, Java and JS
      primitive and typed arrays, SIMD (SSE2) in assembly for `f64` adds.
      Check: R within 1.5x of the hand-written reference.

**Gate:** every 5.0 self-test passes on every target, the result matrix
has no split rows, and matrix benchmarks run within 1.5x on every target.

## M6. Modules and libraries

- [ ] 6.1 Modules and imports, one file per module. Check: multi-file
      conformance programs.
- [ ] 6.2 Standard library written in Rosetta (lists, maps, strings, math).
      Check: library tests run on all five targets.
- [ ] 6.3 Foreign functions: declare a target function and its type; the
      backend calls it directly. Check: one program per target calls a
      native function.

## M7. Agent writability

- [ ] 7.1 `docs/LANGUAGE.md`: the whole language on one page, under 2,000
      words, written for an agent with no other context.
- [ ] 7.2 Held-out task set: 40 small tasks with tests, never used while
      building the language. Stored with their hidden tests.
- [ ] 7.3 A/B harness: a fresh agent gets `LANGUAGE.md` and solves each task
      in Rosetta, and separately in the target directly. Records first-pass
      success (`A`), tokens spent and time. Check: harness runs end to end
      with a fixed model and records the model name.
- [ ] 7.4 Climb `A`: change only the language or its docs between scored
      rounds, never during one. Keep changes that raise `A` without
      lowering C or raising T.

**Gate:** `A` at +10 points or better on the held-out set.

## M8. Tooling for agents

- [ ] 8.1 `rosetta check --json`: machine-readable diagnostics with a
      suggested edit for each error.
- [ ] 8.2 `rosetta explain <node>`: the type and lowered code for any span.
- [ ] 8.3 Language server for editors, using the same diagnostics.
- [ ] 8.4 Incremental compile. Check: K under 2 s for the suite.

## M9. Assembly target, full

- [ ] 9.1 Strings and closures in assembly.
- [ ] 9.2 A simple copying collector replacing the arena for long runs.
- [ ] 9.3 Windows x64 calling convention as a second assembly flavour.

**Gate:** asm passes every program outside the documented exclusions.

## M10. First release

- [ ] 10.1 Version 0.1.0 with a changelog and pinned semantics.
- [ ] 10.2 Measures table in the README filled from `docs/metrics.json`.
- [ ] 10.3 Stability promise: programs that pass the 0.1 suite keep
      passing in every 0.x release.

## Out of scope for now

- A visual or binary-only notation that people cannot read.
- Concurrency (Elixir processes, JS async) before M10.
- Targets beyond the five, until M10 ships.
