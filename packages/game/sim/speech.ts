import { isAware } from './senses.ts';
import type { Sim } from './Sim.ts';
import type { Listener, Villager } from './types.ts';

// Speaking: an islander says one line at a time, and a line takes as long as its words.
//
// Speaking (the `say` tool: actions.ts). What the mind means to say is an event at once (events.ts
// `meant`): the speaker keeps that, so the words are in what it remembers from the moment it decided
// on them, said yet or not, and a mind that thinks again meanwhile knows what it has answered. A line
// is said by its event (`said`), which those in earshot hear at that moment (senses.ts), whoever it
// is for; it then takes `spokenFor`
// game seconds, about as long as it stands over the speaker's head on screen, through which they
// begin no other. A line that comes meanwhile waits and is said after it (Speech.waiting), at most
// WAITING_MOST of them: a reply of several sentences comes out as several lines in a row, and words
// longer than a line are cut into lines where a sentence ends (`linesOf`). Whoever is aware of
// nothing (senses.ts `isAware`: asleep) says nothing: what they were to say waits until they are,
// so an answer thought of while falling asleep is said on waking. Speaking takes nothing from what
// the body is doing.

/** the longest a line is (characters; first value) */
export const LINE_MOST = 200;
/** the lines that may wait behind the one being said (first value) */
export const WAITING_MOST = 5;
/** a line's time (game seconds): two seconds on screen, and 0.3 s a character (first values) */
const LINE = 120, CHARACTER = 18;

/** How long saying some words takes (game seconds): a letter of an alphabet counts as a third of a
 * character that is a word or a syllable by itself. */
export function spokenFor( words: string ): number {

	let characters = 0;
	for ( const c of words ) characters += /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test( c ) ? 1 : 1 / 3;
	return Math.ceil( LINE + CHARACTER * characters );

}

function utter( sim: Sim, v: Villager, words: string, to?: Listener ): void {

	const tick = sim.state.systems.clock.tick;
	v.speech.until = tick + spokenFor( words );
	sim.emit( to === undefined ? { kind: 'said', tick, who: v.id, words } : { kind: 'said', tick, who: v.id, words, to: to === 'player' ? to : [ to ] } );

}

/** Words cut into lines of at most LINE_MOST characters, each ending where a sentence does, else at
 * a space, else where it is full. */
export function linesOf( words: string ): string[] {

	const lines: string[] = [];
	let rest = Array.from( words.trim() );
	while ( rest.length > LINE_MOST ) {

		const line = rest.slice( 0, LINE_MOST );
		const end = ( test: ( c: string, k: number ) => boolean ) => line.reduce( ( at, c, k ) => test( c, k ) ? k + 1 : at, 0 );
		const n = end( ( c, k ) => /[。！？…\n]/u.test( c ) || ( /[.!?]/.test( c ) && rest[ k + 1 ] === ' ' ) ) || end( ( c ) => c === ' ' ) || LINE_MOST;
		lines.push( rest.slice( 0, n ).join( '' ).trim() );
		rest = Array.from( rest.slice( n ).join( '' ).trim() );

	}
	if ( rest.length > 0 ) lines.push( rest.join( '' ) );
	return lines;

}

/** An islander says some words, now or after the lines before them; whether there was room for all
 * of them (else none is said). */
export function speak( sim: Sim, v: Villager, words: string, to?: Listener ): boolean {

	const lines = linesOf( words ), now = v.speech.waiting.length === 0 && sim.state.systems.clock.tick >= v.speech.until && isAware( v ), tick = sim.state.systems.clock.tick;
	if ( v.speech.waiting.length + lines.length - ( now ? 1 : 0 ) > WAITING_MOST ) return false;
	sim.emit( to === undefined ? { kind: 'meant', tick, who: v.id, words: words.trim() } : { kind: 'meant', tick, who: v.id, words: words.trim(), to: to === 'player' ? to : [ to ] } );
	if ( now ) utter( sim, v, lines.shift()!, to );
	for ( const line of lines ) v.speech.waiting.push( to === undefined ? { words: line } : { words: line, to } );
	return true;

}

/** Each tick: the next line waiting is said once the one before it is over, by whoever is aware;
 * one for someone who has died since is never said. */
export function stepSpeech( sim: Sim, v: Villager ): void {

	if ( v.speech.waiting.length === 0 || sim.state.systems.clock.tick < v.speech.until || ! isAware( v ) ) return;
	const { words, to } = v.speech.waiting.shift()!;
	if ( to === undefined || to === 'player' || sim.villager( to ) ) utter( sim, v, words, to );

}
