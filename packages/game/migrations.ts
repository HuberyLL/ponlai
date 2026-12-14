// The save's upgrade chain: for each format number n, the step that makes a save of n one of n + 1.
//
// The save's upgrade chain: a table from a format number n to the step that makes a parsed save of
// format n one of format n + 1 (save.ts SAVE_FORMAT). Reading a save of an older format runs every
// step from its number up to the current one, in order (`migrate`, which save.ts `inspectSave`
// runs before it checks the save's shape); the rest of the game only ever sees the current format.
// A save whose chain lacks a step, or whose step throws, cannot be read.
//
// A step reads nothing but the save: no clock, no random number, no registry, no world. The
// registry changes from build to build, and the step from n to n + 1 must do the same thing in
// every build after it, so every id it names is a literal in it. That is also why this file sits
// beside save.ts and not in sim/: a step names content's old and new ids, which the simulation's
// core never does. A step may change the object it is given and return it. The chain stamps each
// step's result with its number; a step does not write `format`. Content the game removes goes in
// a step too: the step decides where what was there goes, and may say so in the record (its
// entries are in the same save).
//
// Rules: until the game's first public version a change of the save's shape raises SAVE_FORMAT
// with no step, and older saves are not read. From that version on, every raise comes with its
// step, and a sample save of each public version (tools/game/saves/) proves the chain reaches
// today's format: tools/game/verify-save.mjs fails on a sample the chain cannot carry.

/** A parsed save of format n made one of format n + 1. It reads nothing but the save. */
export type Migration = ( save: Record<string, unknown> ) => Record<string, unknown>;

/** format n to its step to n + 1 */
export type Migrations = Readonly<Record<number, Migration>>;

/** The game's chain: empty, as no public version has saves to carry over yet. */
export const MIGRATIONS: Migrations = {};

/** A parsed save of format `from` brought to format `to` through `chain`; null when a step is
 * missing, throws or returns no object (the error is reported on the console). */
export function migrate( save: Record<string, unknown>, from: number, to: number, chain: Migrations = MIGRATIONS ): Record<string, unknown> | null {

	let at = save;
	for ( let n = from; n < to; n ++ ) {

		const step = chain[ n ];
		if ( ! step ) return null;
		let next: unknown;
		try {

			next = step( at );

		} catch ( error ) {

			console.error( `The save could not be carried from format ${ n } to ${ n + 1 }`, error );
			return null;

		}
		if ( next === null || typeof next !== 'object' || Array.isArray( next ) ) return null;
		at = next as Record<string, unknown>;
		at.format = n + 1;

	}
	return at;

}
