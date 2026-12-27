// Long light frames that stand by themselves: masts, towers, booms, the backbone of a station, the leg of a rig, the
// arm of a crane. All of them are one thing, so many corners about an axis, cut into bays, with a web on every side
// ( Spans.ts has the flat ones, which carry a roof ).
//
// What such a frame may weigh decides how it looks. Where nothing is heavy it is as thin as a broom handle and as long
// as one likes; on earth it is broad at its foot and its bars are as thick as an arm.
import { type Vec, along, cross, squareTo, unit } from '../../vegetation/grown/Axis.ts';
import type { Bar } from './Skeleton.ts';

export interface Lattice {
	/** its bars are called this and `chord`, `ring`, `web` */
	of?: string;
	/** how many corners it has, and how far they lie from its axis at its foot and at its head */
	sides: number;
	foot: number;
	head?: number;
	/** how long one bay is, metres; a frame that grows narrower has shorter ones toward its head */
	bay: number;
	/** what crosses each side: one slant, one after the other, or both, or the two halves of a K */
	web?: 'slants' | 'crossed' | 'kays' | 'none';
	/** how thick the bars at its corners are, and those between them, metres */
	chord: number;
	brace: number;
	round?: boolean;
	/** no bars across at the bays' ends */
	bare?: boolean;
	/** its first corner lies so far round from `up`, a share of a side */
	turn?: number;
	/** the sides without a web, by their numbers: where one goes in */
	open?: readonly number[];
}
/** The corners of such a frame at a share of its way, for whatever is fixed to it. */
export function latticeCorners( from: Vec, to: Vec, { sides, foot, head = foot, turn = 0.5 }: Pick<Lattice, 'sides' | 'foot' | 'head' | 'turn'>, share: number, up: Vec = [ 0, 1, 0 ] ): Vec[] {

	const d = unit( along( to, from, - 1 ) ), u = squareTo( Math.abs( d[ 0 ] * up[ 0 ] + d[ 1 ] * up[ 1 ] + d[ 2 ] * up[ 2 ] ) > 0.99 ? [ 0, 0, 1 ] : up, d ), v = cross( d, u ), r = foot + ( head - foot ) * share, at = [ 0, 1, 2 ].map( ( e ) => from[ e ] + ( to[ e ] - from[ e ] ) * share ) as Vec;
	return Array.from( { length: sides }, ( _, k ) => { const a = 2 * Math.PI * ( k + turn ) / sides; return along( along( at, u, r * Math.cos( a ) ), v, r * Math.sin( a ) ); } );

}
export function latticeBars( from: Vec, to: Vec, n: Lattice, up?: Vec ): Bar[] {

	const { of = 'lattice', sides, foot, head = foot, bay, web = 'slants', chord, brace, round = true, bare = false, open = [] } = n, long = Math.hypot( ...along( to, from, - 1 ) ), bars: Bar[] = [], cuts = [ 0 ];
	// ( bays shrink with the frame, so that their slants all lean alike )
	for ( let at = 0; at < long - 1e-6; ) { const r = foot + ( head - foot ) * at / long; at += Math.max( 0.25, bay * r / foot ); cuts.push( at ); }
	const k = long / cuts[ cuts.length - 1 ], rings = cuts.map( ( c ) => latticeCorners( from, to, n, c * k / long, up ) );
	const bar = ( name: string, a: Vec, b: Vec, thick: number ) => { if ( Math.hypot( ...along( b, a, - 1 ) ) > 0.05 ) bars.push( { as: 'strut', of: `${ of } ${ name }`, from: a, to: b, high: thick, wide: thick, ...round ? { round } : {} } ); };
	for ( let i = 0; i < sides; i ++ ) bar( 'chord', rings[ 0 ][ i ], rings[ rings.length - 1 ][ i ], chord );
	rings.forEach( ( ring, j ) => {

		if ( ! bare || j === 0 || j === rings.length - 1 ) for ( let i = 0; i < ( sides === 2 ? 1 : sides ); i ++ ) bar( 'ring', ring[ i ], ring[ ( i + 1 ) % sides ], brace );
		if ( ! j || web === 'none' ) return;
		const low = rings[ j - 1 ];
		for ( let i = 0; i < ( sides === 2 ? 1 : sides ); i ++ ) {

			if ( open.includes( i ) ) continue;
			const [ a, b, c, d ] = [ low[ i ], low[ ( i + 1 ) % sides ], ring[ ( i + 1 ) % sides ], ring[ i ] ];
			if ( web === 'kays' ) { const m = [ 0, 1, 2 ].map( ( e ) => ( c[ e ] + d[ e ] ) / 2 ) as Vec; bar( 'web', a, m, brace ); bar( 'web', b, m, brace ); continue; }
			if ( web === 'crossed' || ( i + j ) % 2 ) bar( 'web', a, c, brace );
			if ( web === 'crossed' || ( i + j ) % 2 === 0 ) bar( 'web', b, d, brace );

		}

	} );
	return bars;

}
