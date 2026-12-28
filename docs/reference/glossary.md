# Glossary

The project's own terms, and standard terms with a meaning specific to this project, as the docs and
the code use them. Each entry names the file or page that explains the term in full.

Binding
: The page of this project's facts that goes with a skill: a skill in `skills/<name>/SKILL.md`
  states a general method, and its binding in `docs/bindings/<name>.md` gives the files, tools,
  values and checks that the method uses here.

Cooked world
: The land of an open world worked out ahead and cut into tiles, with what stands on it (`tools/world/`).
  It lies in `artifacts/world/`, never in git.

GPU lock
: The lock that every tool rendering the scene in a browser takes (`tools/kit/gpu-lock.mjs`).
  Timing runs hold it alone; pictures and films share it ([GPU lock](gpu-lock.md)).

Guest
: What a page adds to the open world's frame, such as a fire or a person: it casts shade, tells of its
  pixels as everything else does and is lit with it (`packages/world/guests/Guest.ts`).

Leap
: A change the last picture does not predict: another place, hour or scene. It is said once
  (`OpenWorld.jump`), and everything gathered over many pictures is cleared
  ([Architecture rules](architecture-rules.md#rule-15-a-leap-is-announced-once-and-whatever-depends-on-it-follows)).

Lookdev
: Look development: making each material right on its own. Its values are checked against the
  real range ([Material values](../../skills/fitting-a-look-to-reference-images/SKILL.md#material-values)).

Maker
: A part of the render pipeline that grows a thing from numbers and draws nothing: a plant, a ground, a
  building, a creature (`packages/render/making/` and the folders beside it).

NPC
: A character of a game that the player does not play. What decides for one is its mind
  (`game/npc/`), a language model that reads a page and answers with an act or a line said.

Quality tier
: A named set of what a frame's cost depends on: ultra (the reference), high, medium and low
  (`packages/render/QualityTiers.ts`). A lower tier may draw with a cheaper method, never other
  content.
