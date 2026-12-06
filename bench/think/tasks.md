# Thinking bench: W900 edits

Run from a fresh agent with the brief below. Score with `check.mjs`, time
with `time.mjs` on the agent's transcript. Change tools and docs between
rounds, never the brief or the checker.

## Setup

Use a BrickedAndLayered worktree from the `lab` branch with `sheet.mjs`
(PR #226 or later) and `'w900'` listed in `tools/prototypes/car/mockups/index.js`.
Run `bash bench/think/reset.sh <worktree>` before each round. Agents that search
shared notes (such as a Cortex database) can find earlier rounds' answers, so
note in the results whether a round did.

## Brief

You are editing a car mockup for the BrickedAndLayered browser viewer.

- Worktree: `<WT>` (a Git worktree; do not commit, push or switch branches).
- Source: `<WT>/tools/prototypes/car/mockups/w900.rsa`, written in Rosetta
  (1 stud = 1 ft, front is -Z; the source works in inches through `inch()`).
- Build: `node <ROSETTA>/bin/rosetta.mjs build <WT>/tools/prototypes/car/mockups/w900.rsa --js <WT>/tools/prototypes/car/mockups/w900.js --mockup`
- Viewer and review tools are described in `<WT>/docs/DEVELOPMENT.md`.

Tasks:
1. Review the `w900` mockup and fix any shape fault you find.
2. Change the 72 in AeroCab sleeper to a 48 in AeroCab. It stays directly
   behind the cab.
3. Add a pair of chrome air horns on top of the cab roof, one on each side
   of the centre line.

Done when all three are done, the build succeeds and every proportion row
stays within 3%. Reply with one line per task saying what you changed.
