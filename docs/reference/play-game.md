# Play tool

The play tool, `tools/game/play-game.mjs`, plays the game headless and writes what happened. Its
usage, options, outputs and exit codes are in its header
(`node tools/game/play-game.mjs --help --full`). This page covers the rest: what a run guarantees,
how agents that answer late are timed, and how the islanders' brain is tried with it.

## The game it plays

The tool runs the page's own session around the simulation (`packages/game/Session.ts`), one tick
at a time. The script's lines, the blueprints and the commands go through the session's entrances,
as the player's do.

What happened, the tool reads from the one stream that the record and the interface read
(`Session.listen`, `packages/game/sim/events.ts`), each event at its tick. It never watches the
state for changes. The weather is the rules' (`packages/game/sim/weather.ts`).

## Agents that answer late

With an agent that answers at once, such as the stand-in, a run is the simulation's own
deterministic game: the same options write the same files, byte for byte.

An agent whose `choose`, `think`, `talk` or `retell` answers with a Promise never holds up the
page's world. The tool times its answers in one of two ways:

- `--latency 90`: the answer lands that many game seconds after the question, however long it
  takes in real time. An agent whose answers are a function of its perceptions plays a
  reproducible game.
- `--latency real`: while an answer is on its way, the world runs no faster than the page's, so the
  answer finds the world as far on as a player would have seen it. With no answer on its way, the
  world runs as fast as it can. Such a run is not the same twice; its recording is.

## Recordings

A run with a late agent writes `answers.jsonl`: every question with what was read and answered,
word for word, the ticks it was asked and answered at, what the game did with the answer, its
tokens and its cost. A run that stopped early ends with why and when. `--replay` puts those answers
back at their ticks, so the same options play the same game again without a network. If the code
has changed and a question differs from the recorded one, the run names the first that does.

## An agent's module

`--agent` takes the path of a module. Its `createAgent`, or its default export, is called with a
context and returns an `Agent` (`packages/game/sim/agent.ts`), or a Promise of one. The context
holds:

- `note( id, text )`: writes a line of the agent's own in the transcript.
- `asked( id, line, details )`: records what a question was put as and what it took. `line` is
  `choice`, `mind`, `talk` or `retell`; `details` holds `model`, `read`, `said` and `usage`. The
  tool adds the cost.
- `options`: the run's options.

A run ends with exit code 1, its outputs written, when the agent fails several times in a row, when
an error is marked `permanent` (asking again is of no use), or when the budget is spent.

## Trying the brain

`--agent brain` plays the islanders' brain (`packages/game/brain/`) with real models. It costs money
and needs the keys: copy `.env.example` to `.env` in the main checkout and fill it in.

- `tools/game/scripted-brain.mjs`, given as `--agent`, plays the same brain with made-up answers,
  free and without a network.
- `tools/game/play-cards.mjs` plays small scenes many times over and counts how often each comes
  out as hoped. After a change to the words the models read, play all the scenes again.
- `tools/game/verify-brain.mjs` holds what must be so whatever the models answer.
- The game's page plays the same brain over the development or preview server, which reads the
  same keys and logs what each question cost (`packages/game/LiveMinds.ts`). It answers only the
  page it serves, and spends at most 5 US dollars from its start: set `PONLAI_MINDS_BUDGET` in the
  environment that starts it for another limit (`PONLAI_MINDS_BUDGET=20 npm run dev`). At the
  limit it refuses every question and the page stops the game and says so; it goes on once the
  server starts again (`tools/repo/vite-minds.mjs`). Its developer panel of an islander's mind
  (the debug panel's Game folder, Inspect islander) shows what the last decision and the last
  thought read and answered, for the game on the page.
