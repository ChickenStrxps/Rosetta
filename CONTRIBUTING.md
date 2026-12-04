# Contributing

1. Use the shared, anonymous identity in this clone:

   ```sh
   git config user.name "Rosetta contributors"
   git config user.email "rosetta-lang-contributors@users.noreply.github.com"
   git config commit.gpgsign false
   ```

   Leave out `Co-authored-by:` and `Signed-off-by:` trailers. The
   **Anonymous history** check rejects anything else.
2. Pick an open step in [docs/ROADMAP.md](docs/ROADMAP.md). Its check is the
   finish line; add a conformance program it was not written against.
3. Run `bash tools/ci_checks.sh` (Node 24; other toolchains are optional
   locally; CI installs them from roadmap M3).
4. Open a pull request with **Before** and **After** output (compiler
   output, metrics or a screenshot) for the change.
