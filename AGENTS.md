# Agent guide

Rosetta is a small language that compiles to Luau, JavaScript, Java, Elixir
and x86-64 assembly. Read [docs/DESIGN.md](docs/DESIGN.md) and
[docs/ROADMAP.md](docs/ROADMAP.md) first. A local `AGENTS.override.md`, when
present, holds machine-specific instructions; read it and never commit it.

## Getting in

1. `git pull --rebase` on `main`, or branch for larger work.
2. Check the identity (set it if not):
   `git config user.name "Rosetta contributors"`,
   `git config user.email "rosetta-lang-contributors@users.noreply.github.com"`,
   `git config commit.gpgsign false`. No `Co-authored-by:` or
   `Signed-off-by:` trailers, and no model or tool credit anywhere.
3. Run `bash tools/ci_checks.sh` for a baseline and note `docs/metrics.json`.

## Making changes

- Work one roadmap step at a time, following **How to climb** in the roadmap.
  The step's check is the finish line; never weaken it to pass.
- The conformance suite defines the language. No backend is the reference.
- Every behaviour change adds or extends a conformance program or a test in
  `tests/`. Add at least one case the change was not written against.
- Backends only consume core IR. Do not reach back into the AST.
- Keep the compiler dependency-free: plain JavaScript ESM on Node 24, tests
  with `node:test`.
- Ask in the issue before changing `docs/DESIGN.md`, the core IR, number
  semantics or the measures.

## Getting out

- Small, verified changes: commit and push to `main`.
- Larger changes (IR, a new backend, semantics): open a pull request with
  the template, **Before** and **After** output, an independent review and
  green **Checks**. Land with `git push origin HEAD:main` after rebasing on
  `origin/main`. Never use `gh pr merge` or the merge button: even rebase
  merges record the merging account as committer.
- Never commit personal paths, names, emails, keys or tokens.
