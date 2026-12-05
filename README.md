# MASHUP! — the portmanteau word game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jamete21/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)
![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jamete21/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)

Two words walk in. **One word** walks out. MASHUP! is a small, complete browser
word game built for the make.fun bounty
"Build a Word Game People Want to Play". Every round hands you two ordinary
words and dares you to smash them into one blended word — a portmanteau.

## The twist

Most word games ask you to unscramble or guess a word. MASHUP! asks you to
*invent* one that already exists: the answer is always the blend of the two
words on screen. BREAKFAST + LUNCH = **BRUNCH**. SMOKE + FOG = **SMOG**.
SPOON + FORK = **SPORK**. The blend keeps the start of the first word and the
end of the second, and the two one-line hints tell you what each half means —
so every round is a tiny riddle with an "aha!" at the end. The list holds 48
real portmanteaus, from classics (motel, brunch) to modern ones (glamping,
bromance, athleisure).

## How to play

- **Rules:** 8 rounds per game, 30 seconds per round. A correct answer scores
  100 points plus a speed bonus (5 per second left) plus a streak bonus
  (25 per round in your current streak). A wrong answer — or the timer running
  out — costs one of your 3 hearts and reveals the correct blend. Lose all 3
  hearts and the game ends early.
- **Controls:** type on your physical keyboard or tap the on-screen keys.
  **Enter** (or the CHECK button) submits your word, **Backspace** deletes a
  letter. **HINT** reveals one letter for 25 points.
- **Goal:** finish all 8 rounds with the highest score you can, and find as
  many of the 48 blends as possible. The end screen shows your final score,
  best streak, rounds won, and every blend you found. Run out of hearts and
  the game ends on the spot — your score so far is what counts.

## How to run locally

No install, no build step, no network — the game is plain static files under
`game/` (system fonts only).

```sh
node serve.ts            # serves game/ at http://localhost:8080/
# or: node serve.ts --port 8901
```

Then open http://localhost:8080/ in desktop Chrome and play with keyboard
and mouse.

Screenshot states (deterministic, for the dossier):

- `?shot=start&seed=1` — title / how-to-play screen
- `?shot=play&seed=1` — a round in progress, letters typed, score above 0
- `?shot=end&seed=1` — the end screen with results

`&seed=N` shuffles the round order with a seeded shuffle, so the same seed
always deals the same 8 rounds.

## Files

- `game/index.html` — page structure (title, play, and end screens)
- `game/styles.css` — all styling
- `game/src/words.js` — the 48 portmanteaus with source words and hints
- `game/src/game.js` — game logic, timer, keyboard, scoring, screenshots states
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `serve.ts` — tiny static server for local play
- `shots.json` — the three screenshot definitions
- `screenshots/` — real renders of the game (start, play, end)

## License

MIT — see [LICENSE](LICENSE).
