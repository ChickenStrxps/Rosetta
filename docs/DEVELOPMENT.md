# Development

## Checks

`bash tools/ci_checks.sh` runs everything CI runs. It needs Node 24. Luau,
Java 21, Elixir and NASM are optional locally: missing toolchains are
reported and their targets skipped. CI installs them once the backends land
(roadmap M3).

`bash tools/check_anonymous.sh origin/main..HEAD` checks that new commits
use the shared identity with no trailers.

## Layout

- `src/`: the compiler (lexer, parser, types, core IR, backends).
- `runtime/<target>/`: the small runtime each target needs.
- `conformance/`: programs with expected output; the language's definition.
- `tests/`: `node:test` suites.
- `tools/`: check scripts and the card renderer.

## README cards

The cards in `docs/assets/` are rendered by `tools/cards/make_cards.py`
(Python 3 with Pillow, IBM Plex Mono from `tools/cards/fonts/`):

```sh
python tools/cards/make_cards.py [sheet-output-folder]
```

It writes `card.gif`, `strip.gif`, PNG stills and `artwork.json`. Pass a
folder to also write sheets of frames 0, 15, 30 and 45, and look at them
before committing. Do not commit the sheets.
