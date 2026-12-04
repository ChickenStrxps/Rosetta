# Conformance suite

Each program lives in `<nn>-<name>/`:

- `main.rsa`: the Rosetta source, already in canonical format.
- `expected.txt`: the exact standard output, ending in a newline.
- `ref/` (optional): hand-written references, one per target
  (`main.luau`, `main.mjs`, `Main.java`, `main.exs`, `main.asm`).
- `skip.txt` (optional): one target per line that this program does not yet
  run on, each with a reason after `#`.

The suite, not any one backend, defines what Rosetta means.
