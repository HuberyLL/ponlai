import type { Sim } from './Sim.ts';

// How long an islander's writing may be, counted as the language it writes in is counted.
//
// The islanders of a game write in one language (types.ts `language`). Chinese is counted in
// characters, a language that puts spaces between its words in words, so one limit is two numbers
// (Most): the same thought takes about 0.6 English words for each Chinese character. A Chinese
// character among such words is a word of its own, so writing without spaces is counted too.

/** the most a text holds, by how its language is counted */
export interface Most { characters: number; words: number }

/** What a language (a tag: zh-CN) is counted in. */
export const countedBy = ( language: string ): keyof Most => language.startsWith( 'zh' ) ? 'characters' : 'words';

/** How long a text is, as its language is counted. */
export function lengthOf( language: string, text: string ): number {

	return countedBy( language ) === 'characters' ? Array.from( text ).length : ( text.match( /\p{Script=Han}|[^\s\p{Script=Han}]+/gu ) ?? [] ).length;

}

/** Why a text is too long (what it holds, and how much this has), or null where it fits. */
export function tooLong( sim: Sim, text: string, most: Most ): string | null {

	const language = sim.state.systems.language.tag, by = countedBy( language ), n = lengthOf( language, text );
	return n > most[ by ] ? `holds ${ most[ by ] } ${ by }, and this has ${ n }` : null;

}
