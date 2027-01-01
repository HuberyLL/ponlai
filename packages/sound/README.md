# The sound system

It plays what sounds in a world: where it is, as loud as it is there, and as one would hear it. The
package knows no game and no sound: a game gives it a list, and the world says what happens. What is
heard is worked out in plain numbers (`Hearing.ts`), which Node.js checks; the browser's Web Audio only
plays it (`Speakers.ts`). What each file does and why is in its header
(`node tools/repo/code-map.mjs packages/sound`).

## How it thinks

1. **Everything has a real loudness.** A cricket has 54 dB at its edge, thunder 112. The air does the
   rest: what is twice as far off is 6 dB softer, what is far off is dull and comes late, a hill takes the
   high notes, what flies by changes its pitch. So nobody sets how far a sound is heard.
2. **The ear gets used to loudness**, as the eye does to light. What is loud raises the level that
   the ear is used to at once, and it sinks slowly after. What lies far under it is not heard. So birds fall
   silent in a fight and come back after it, and no one writes a rule for each pair of sounds.
3. **Two things are said, since they are no matter of loudness**: that a group makes way for another
   (`Yields`: music for a voice), and what the time asks for (`Mood`: a fight, a page over the game).
4. **The 40 that count most are played.** The others go on unheard and come back where they would be.

Music stands outside the world: it has a level of its own, and no place.

## Use

```ts
import { Hearing, Recordings, Score, Speakers, type Sounds } from '../packages/sound/index.ts';

const SOUNDS = {
  owl: { group: 'ambience', loud: 72, takes: 2, pitch: 1, uneven: 3 }, // owl-1, owl-2: 72 dB at its edge
  brook: { group: 'ambience', loud: 58, wide: 2, takes: 1, goes: true }, // it goes on until it is stopped
} as const satisfies Sounds;

// (in a key's or a click's handler: a browser lets no page sound before one)
const context = new AudioContext(), recordings = new Recordings( SOUNDS, fetchFile, ( bytes ) => context.decodeAudioData( bytes ) );
const hearing = new Hearing( SOUNDS, recordings.known ), speakers = new Speakers( context, recordings.known );

hearing.begin( 'owl', [ 12, 6, - 40 ] );
const brook = hearing.begin( 'brook', [ { at: [ 3, 0, 5 ], much: 1 }, { at: [ 6, 0, 9 ], much: 2 } ] );

// once a picture, which came so many seconds after the last one
hearing.step( context.currentTime, { at: eye, ahead, right, up }, gone );
speakers.step( hearing );
```

- **A sound is one line of the list** (`Sound.ts` `Sound`). Recordings may be as loud as they like: each
  is measured as it comes, and played as loud as the list says.
- **What lies along a line or in a field is given as many places** with a share each: a river, a shore, the
  crowns of a wood. From afar it comes from there, and in its midst from all round.
- **What goes on needs no recording that fits its own beginning.** It is put together from pieces that
  run into one another. Only the layers of a piece of music have to loop to the sample (`loops`).
- **Whoever began a sound may move it** (`at`), make it louder (`lift`) and end it (`stop`).
- **What has no recording is silent**, and drowns nothing; one that could not be had is named in
  `recordings.missing`.

## What it does not do yet

Walls do not muffle what is behind them, since only the land's heights are asked (`Air.detour`). A long piece
of music is held in memory as a whole.

## Check it

- `tools/sound/verify-sound.mjs`: what is heard, in numbers, without a browser.
- `tools/sound/verify-playing.mjs`: what a browser makes of it, by the waves that come out.
- `tools/sound/listen.mjs`: what is heard at a place of the open world, and how loudly.
