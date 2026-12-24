// A rock's numbers fitted to the size of what they are laid on.
//
// Rock is broken by the same cracks at every size: a stone a third as thick has come out from between cracks a third
// as far apart. So the blocks go with the body: laid on a pillar, cracks meant for a cliff would leave three blocks of it.
// What weather does to a face does not: grain, sheets and rills have the size they have on any rock.
import { type Sites, bedrock, site } from './Land.ts';
import type { Body, MassNumbers, Triple } from './Mass.ts';
import type { ReliefNumbers } from './Relief.ts';
import type { RockNumbers } from './Rock.ts';

/** Cracks `k` times as far apart. */
export function sized( n: MassNumbers, k: number ): MassNumbers {

	const by = ( v: Triple ): Triple => [ v[ 0 ] * k, v[ 1 ] * k, v[ 2 ] * k ];
	return { ...n, warp: n.warp.map( by ), trim: n.trim * k, cuts: n.cuts.map( ( c ) => ( { ...c, size: by( c.size ), proud: c.proud * k, loose: c.loose * k, wander: [ c.wander[ 0 ] * k, c.wander[ 1 ] * k ], open: [ c.open[ 0 ] * k, c.open[ 1 ] * k ] } ) ) };

}

/** How far inside a body its deepest point lies, metres, looked for in a box x0, x1, y0, y1, z0, z1. */
export function thickness( body: Body, box: readonly number[] ): number {

	const N = 22;
	let deep = 0;
	for ( let k = 0; k <= N; k ++ ) for ( let j = 0; j <= N; j ++ ) for ( let i = 0; i <= N; i ++ ) deep = Math.max( deep, - body( box[ 0 ] + ( box[ 1 ] - box[ 0 ] ) * i / N, box[ 2 ] + ( box[ 3 ] - box[ 2 ] ) * j / N, box[ 4 ] + ( box[ 5 ] - box[ 4 ] ) * k / N ) );
	return deep;

}

/** The numbers for a body whose deepest point lies `deep` metres inside: its largest blocks are no longer than a fifth more
 * than that, nor taller than it is thick, and beds without joints no thicker than three fifths of it. */
export function fitted( n: RockNumbers, deep: number ): RockNumbers {

	const largest = n.mass.cuts.slice( 0, 2 ).reduce( ( l, { size: [ a, b, c ] } ) => Math.max( l, a > 0 ? Math.max( a, b ) : 2 * c ), 0 );
	if ( largest === 0 ) return n;
	const k = Math.min( 1, 1.2 * deep / largest ), mass = sized( n.mass, k );
	return {
		...n, mass: { ...mass, cuts: mass.cuts.map( ( c ) => ( { ...c, size: [ c.size[ 0 ], c.size[ 1 ], Math.min( c.size[ 2 ], 2 * deep ) ] as const } ) ) },
		slabs: n.slabs?.map( ( s ) => ( { ...s, length: s.length * k, piece: s.piece * k, high: s.high * k } ) ), wear: { ...n.wear, fresh: n.wear.fresh * Math.sqrt( k ), worn: n.wear.worn * Math.sqrt( k ) },
	};

}

/** The rock of a land's walls, of all in the box x0, x1, z0, z1: its numbers for walls as high as the highest there, and the body
 * those weather back to. Where the ground holds it lies `deep` metres down. */
export function walls( n: RockNumbers, sites: Sites, deep: number, [ x0, x1, z0, z1 ]: readonly number[] ): { rock: RockNumbers; body: Body } {

	const at = site();
	let high = 0;
	for ( let z = z0; z <= z1; z += 0.2 ) for ( let x = x0; x <= x1; x += 0.2 ) if ( sites.bare( sites.at( x, z, at ) ) > 0.5 ) high = Math.max( high, at.y - at.level );
	// (blocks between joints stand out of their body on the whole, beds without them as often fall short of it; and a wall's
	// face is to be where the land has it)
	const rock = fitted( n, high / 2 ), { trim, cuts } = rock.mass, under = bedrock( sites, deep, trim ), out = cuts.length > 0 && cuts[ 0 ].size[ 0 ] > 0 ? 0.7 * trim : 0;
	return { rock, body: ( x, y, z ) => under( x, y, z ) + out };

}

/** Relief `k` times as deep: a stone thinner than what weather takes off a face would be gone. */
export function eased( n: ReliefNumbers, k: number ): ReliefNumbers {

	if ( k >= 1 ) return n;
	return {
		...n, layers: n.layers && { ...n.layers, depth: n.layers.depth * k }, sheets: n.sheets?.map( ( s ) => ( { ...s, high: s.high * k, lean: ( s.lean ?? 0 ) * k } ) ), dishes: n.dishes?.map( ( d ) => ( { ...d, deep: d.deep * k } ) ),
		pits: n.pits?.map( ( p ) => ( { ...p, deep: p.deep * k } ) ), flutes: n.flutes && { ...n.flutes, deep: n.flutes.deep * k }, grain: n.grain && { ...n.grain, high: n.grain.high * k },
	};

}
