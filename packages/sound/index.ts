// The sound system's entry point: the only names other packages and the pages import from it.
//
// README.md says how the parts fit. All of it is plain TypeScript and loads in Node.js; only Speakers.ts needs Web Audio, which a page hands it.
export { Hearing } from './Hearing.ts';
export type { Sounding } from './Hearing.ts';
export { Recordings } from './Recordings.ts';
export { Score } from './Score.ts';
export type { Tune } from './Score.ts';
export { GROUPS } from './Sound.ts';
export type { Ear, Group, Mood, Sounds, Yields } from './Sound.ts';
export { Speakers } from './Speakers.ts';
