// A change of a world: what it did to the facts, why, and by whom, and how it is written down.
//
// It holds what came of a rule and not the rule's call, so it can be done again by any later version of the game, by a copy of the world
// on another machine, or after a power cut. The changes of a world are numbered one by one, and a line of its log is one of them.
import { type Cells, fromJson, toJson } from './shape.ts';

/** What a thing is called, everywhere and for ever. */
export type Id = string;

export type Op =
	/** the thing is, from now on, inside another ( '': in none, and so a piece of its own ) */
	| readonly [ 'put', Id, Id ]
	| readonly [ 'set', Id, string, unknown ]
	| readonly [ 'clear', Id, string ]
	/** some cells of a field: from which on, and what they are now */
	| readonly [ 'cells', Id, string, number, Cells ]
	/** the thing is no more; nothing is inside it */
	| readonly [ 'gone', Id ];

export interface Change {
	/** one more than that of the change before */
	readonly n: number;
	readonly why: string;
	/** whose doing it was; '': nobody's */
	readonly by: Id;
	/** the things whose pieces it touched */
	readonly pieces: readonly Id[];
	readonly ops: readonly Op[];
}

export function changeText( { n, why, by, pieces, ops }: Change ): string {

	return JSON.stringify( [ n, why, by, pieces, ops.map( ( op ) => op[ 0 ] === 'set' ? [ op[ 0 ], op[ 1 ], op[ 2 ], toJson( op[ 3 ] ) ] : op[ 0 ] === 'cells' ? [ op[ 0 ], op[ 1 ], op[ 2 ], op[ 3 ], toJson( op[ 4 ] ) ] : op ) ] );

}

export function readChange( line: string ): Change {

	const [ n, why, by, pieces, ops ] = JSON.parse( line ) as [ number, string, Id, Id[], unknown[][] ];
	for ( const op of ops ) if ( op[ 0 ] === 'set' || op[ 0 ] === 'cells' ) op[ op.length - 1 ] = fromJson( op[ op.length - 1 ] );
	return { n, why, by, pieces, ops: ops as unknown as Op[] };

}
