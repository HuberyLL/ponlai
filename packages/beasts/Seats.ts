// Where on a body a spell comes together: before its mouths, at its brow or its horn, before its breast, between its wings, under the fore
// foot it holds up, at the tips of its tails, under its feet, over it in the sky, or about all of it ( Fight.ts `Seat` ).
//
// A beast with many heads casts out of each of its mouths, and one with many tails from each of their tips, so one seat may be many places.
import type { BodyHead, Bones } from './Body.ts';
import type { Seat } from './Fight.ts';
import type { WingBones } from './Wings.ts';
import { add, blend, size, sub, times, type Vec } from './turns.ts';

/** how far before its nose its mouth holds what it gives out, and how far behind and over that its horn is, of how long its head is */
const BEFORE = 0.3, BROW = { back: 0.45, up: 0.55 };
/** how far over it in the sky a storm gathers, and how far before its chest what its breast gives out, of how large it is */
const SKY = 2.6, BREAST = 0.4;

/** What the bodies of every plan have in common, as far as seats go. */
type Any = BodyHead & { spine: number[]; head: number; nose: number | Vec; wings?: WingBones[]; tail?: number[] | { end: number } | Vec; legs?: readonly { kind?: string; side?: number; ball?: number; bones: readonly number[] }[] };

/** The seats of one body; `large`: how large it is to look at ( m ). */
export function seatsOf( head: BodyHead, bones: Bones, large: number ): ( seat: Seat, side: number, place: Vec ) => Vec[] {

	const body = head as Any, { at, grown = [], spine } = body, nose = typeof body.nose === 'number' ? at[ body.nose ] : body.nose, out = sub( nose, at[ body.head ] ), long = size( out );
	const mouth = add( nose, out, BEFORE ), brow = add( add( nose, out, - BROW.back ), [ 0, 1, 0 ], BROW.up * long );
	// ( each of the other heads is as the first one is, and sits on the last joint of its neck )
	const heads = [ { bone: body.head, mouth, brow }, ...grown.filter( ( { kind } ) => kind === 'neck' ).map( ( { bones: row } ) => { const bone = row[ row.length - 1 ], by = sub( at[ bone ], at[ body.head ] ); return { bone, mouth: add( mouth, by ), brow: add( brow, by ) }; } ) ];
	const tail = Array.isArray( body.tail ) ? body.plan === 'long' ? spine : body.tail as number[] : body.tail ? [ body.tail.end ] : [], ends = [ tail, ...grown.filter( ( { kind } ) => kind === 'tail' ).map( ( { bones: row } ) => row ) ].flatMap( ( row ) => row.slice( - 1 ) );
	const hangs = ( head as { hangs?: { bones: number[]; kind: string }[] } ).hangs ?? [], plumes = body.plan === 'bird' ? hangs.filter( ( { kind } ) => kind === 'plume' ).map( ( { bones: row } ) => row[ row.length - 1 ] ) : [], tips = plumes.length ? plumes : ends;
	const chest = body.plan === 'long' ? spine[ Math.min( 2, spine.length - 1 ) ] : spine[ spine.length - 1 ], fore = ( body.legs ?? [] ).filter( ( { kind } ) => kind === 'fore' ), wrists = ( body.wings ?? [] ).map( ( w ) => w.bones[ 2 ] );
	// ( before its breast and clear of its neck and its mane, a little toward where its wings are )
	const clear = Math.max( BREAST * large, 1.15 * Math.hypot( nose[ 0 ] - at[ chest ][ 0 ], nose[ 2 ] - at[ chest ][ 2 ] ) );
	const before = ( bone: number, far: number ): Vec => bones.carry( bone, add( at[ bone ], [ 0, 0, 1 ], far ) );
	return ( seat, side, place ) => {

		switch ( seat ) {

			case 'mouth': return heads.map( ( h ) => bones.carry( h.bone, h.mouth ) );
			case 'brow': return heads.map( ( h ) => bones.carry( h.bone, h.brow ) );
			case 'tail': return tips.length ? tips.map( ( b ): Vec => [ ...bones.at[ b ] ] ) : [ place ];
			case 'wings': return wrists.length > 1 ? [ blend( blend( bones.at[ wrists[ 0 ] ], bones.at[ wrists[ 1 ] ], 0.5 ), before( chest, clear ), 0.85 ) ] : [ before( chest, clear ) ];
			case 'paw': { const leg = fore.find( ( l ) => l.side === side ) ?? fore[ 0 ]; return [ leg?.ball === undefined ? before( chest, BREAST * large ) : add( bones.at[ leg.ball ], sub( before( chest, 1 ), before( chest, 0 ) ), 0.16 * large ) ]; }
			case 'breast': return [ before( chest, BREAST * large ) ];
			case 'feet': return [ [ place[ 0 ], Math.min( ...bones.at.map( ( p ) => p[ 1 ] ) ), place[ 2 ] ] ];
			case 'sky': return [ add( place, [ 0, 1, 0 ], SKY * large ) ];
			case 'body': return [ body.plan === 'long' ? place : times( spine.reduce( ( sum: Vec, b ) => add( sum, bones.at[ b ] ), [ 0, 0, 0 ] ), 1 / spine.length ) ];

		}

	};

}
