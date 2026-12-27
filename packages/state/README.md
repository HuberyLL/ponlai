# The state of a world

All that is so in a world and cannot be worked out again is a **fact**: which thing has which value of
which property. The facts are one table. A save is that table written down, so no system has a save of
its own, and none can forget something. The package knows no tree, person or coin: a game declares its
words, and the rest is the same for any game. It is plain TypeScript without three.js or a browser.

What each file does and why is in its header (`node tools/repo/code-map.mjs packages/state`). Two
sample worlds with different rules, in `sample/`, are played by the check
(`tools/state/verify-state.mjs`) and are there to be read as examples.

## Use

```ts
import { fact, flag, MemoryStore, number, vocabulary, World } from '../packages/state/index.ts';

const FARM = vocabulary( 'farm', { apples: fact( number, 0 ), asleep: fact( flag, false ) } );
const world = await World.create( { store: new MemoryStore(), name: 'my-world', vocabularies: [ FARM ] } );

const ann = world.change( 'was born', '', ( edit ) => edit.make( '' ) );
world.change( 'picked an apple', ann, ( edit ) => edit.set( ann, FARM.facts.apples, world.get( ann, FARM.facts.apples ) + 1 ) );
await world.kept(); // outlasts a power cut from here on
await world.save(); // the log begins anew
```

`World.open` with the same setting gives the world after the last change that was kept.

- **Change facts only through `change`.** It is made wholly or not at all, at once, with its reason.
- **Keep nothing else that lasts.** A timer, a promise, a list or a reference to an object is lost at
  the next opening. What somebody is doing is a fact with its end; an answer that is waited for is a
  fact too, so it is asked for again. What can be worked out from facts comes from `derive`.
- **Draw luck with `lot`**, from the seed, whom it is about, when and what for. No generator has a
  state to save.
- **What is not here is told.** A thing in none (`make( '' )`) is the root of a piece, which is saved,
  brought (`bring`) and let go (`letGo`) as a whole. Asking for what is not here throws. `peek` is for
  what may never have been written of, such as a tree that grew from the seed.

## Change the rules

There is no version of a save. Each piece remembers the conversions it went through and goes through
the others, in order, when it is next read.

| What changes | What to do |
| --- | --- |
| A new fact | Declare it. Things from before have its value for "nothing written". |
| One more word in a `one` | Add it. |
| A fact nobody needs | Take it out and put its name in `retired`. Old values lie there unread. |
| A fact has another meaning, unit or shape | Give it a **new name**, retire the old one, and add a conversion at the end of the list. |

`compare` finds a declaration that would misread old saves, against the words as they were written down
(`bookOf`). It cannot see a fact that means something else under its old name and shape: gold that is
silver from today needs a new name, and only whoever changes it knows.

## Go to another world

`gate.ts` takes a person, with all that is in them, from one world to another, whatever the two are.
They are one save that goes along: what they are everywhere (the vocabularies both share), and what
they have come to in each world, side by side. Each world reads the words it knows, carries the others
along untouched, and may make something of them when somebody comes in (`Customs.admit`). Of its own
words it believes only what it wrote itself, unless it trusts the world they come from.

## Limits

- One program at a time has a store open.
- A conversion sees one piece, not the whole world.
- A save writes the list of all pieces anew, and tidying reads the list of every save in the store.
- A world whose key is accepted is believed that whoever it sends is there. One that never answers
  holds a traveller up.
- A fork has a name of its own, and needs a key of its own. A world that went back in time under its old
  name would no longer agree with the others about who is where.
- `erase` takes a piece out of every save, mark and log of its world. It does not touch what others'
  facts say of it, or worlds that were forked before.
