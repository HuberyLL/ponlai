// A wall of blocks for any plan: bands of courses one over another, each of its own block, mortar behind the
// joints, and what carries the wall over a door or a window. ( the laying: plan/Courses.ts )
//
// A wall is told where it runs and what it leaves open, and is given a list of what it is made of. The same
// wall comes out as fitted brick over stone, as brick alone or as rubble, and any of them round any plan.
import { type Block, type Coat, type Hole, type Stretch, type Structure, type Timber, type Vec, type WallFace, courseOf, facesOf, growCoat, joined, slabsOf } from '../../render/building.ts';
import { Y, block, from, jog, timber } from './Laying.ts';

export interface Band {
	/** how high over the wall's foot it ends; the last one goes on to the wall's head */
	upto?: number;
	name: string;
	block: Block;
	/** what shows in the joints, how wide they are, how far behind the blocks' faces it lies */
	bed: Block;
	joint: number;
	back: number;
	/** how far the band's face stands in from the wall's */
	inset?: number;
	/** after so many blocks along the wall one lies across it */
	across?: number;
	loose: readonly [ along: number, out: number, askew: number ];
	variants?: number;
	older?: number;
	/** its blocks are cut as high as the courses that fill the band: stone, not brick */
	fits?: boolean;
	/** what is laid over the blocks, its face flush with the wall's */
	coat?: Coat;
}
/** What a wall is made of. `lintel`: the beam over an opening with a straight head; `voussoir`: the block an arch is built of, its length from the inner to the outer edge of the ring; `sill`: what lies under a window, and how far it stands out. */
export interface Masonry { bands: readonly Band[]; lintel: Timber; voussoir: Block; sill?: { block: Block; high: number; out: number } }

const round = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;

/** The heights between two at which a wall's plan changes, and as many more as it takes for none to be further from the next than `most`. */
function levelsOf( chain: readonly Stretch[], low: number, high: number, most: number ): number[] {

	const at = [ low, high ];
	for ( const { foot, head, rise = 0, ring = 0 } of chain.flatMap( ( r ) => r.holes ?? [] ) ) at.push( foot, head, head + rise + ring, ...rise ? Array.from( { length: 6 }, ( _, k ) => head + ( rise + ring ) * ( k + 1 ) / 7 ) : [] );
	const all = at.filter( ( v ) => v >= low - 1e-6 && v <= high + 1e-6 ).sort( ( a, b ) => a - b ).filter( ( v, k, a ) => ! k || v - a[ k - 1 ] > 0.012 );
	return all.flatMap( ( v, k ) => { if ( ! k ) return [ v ]; const a = all[ k - 1 ], n = Math.ceil( ( v - a ) / most - 1e-6 ); return Array.from( { length: n }, ( _, j ) => a + ( v - a ) * ( j + 1 ) / n ); } );

}

/** Lays walls. Those whose ends meet are laid as one that turns the corner. */
export function masoned( s: Structure, runs: readonly Stretch[], { bands, lintel, voussoir, sill }: Masonry ): void {

	for ( const chain of joined( runs.map( ( r ) => ( { ...r, holes: r.holes?.flatMap( ( h ): Hole[] => sill && h.foot > sill.high ? [ h, { at: h.at, wide: h.wide + 0.16, foot: h.foot - sill.high, head: h.foot } ] : [ h ] ) } ) ) ) ) {

		const top = Math.max( ...chain.flatMap( ( r ) => r.head.map( ( [ , h ] ) => h ) ) );
		let y = 0, row = 0;
		for ( const { upto = top, name, block: said, bed, joint, back, inset: behind = 0, across, loose, variants = 14, older = 0.18, coat, fits } of bands ) {

			const [ long, usual, deep ] = said.size, room = Math.min( upto, top ) - y, inset = behind + ( coat?.thick ?? 0 );
			if ( room < 0.5 * usual ) continue;
			// (whole courses fill a band: the joints under them give way a little)
			let count = Math.max( 1, Math.round( room / ( usual + joint ) ) );
			if ( ! fits && room / count - usual < 0.5 * joint && count > 1 ) count --;
			const pitch = room / count, high = fits ? tidy( pitch - joint ) : usual, n = fits ? { ...said, size: [ long, high, deep ] as Vec } : said;
			for ( let k = 0; k < count; k ++, row ++ ) for ( const { at, along, out, long: l, end } of courseOf( chain, y + k * pitch + ( pitch - high ) / 2, row, { size: n.size, joint, across }, inset ) ) {

				const cut = end ? long : Math.abs( l - long ) < 0.006 ? long : tidy( round( l, 0.01 ) ), whole = cut === long, one = block( s, whole ? name : `${ name } cut`, whole ? n : { ...n, size: [ cut, high, deep ] }, whole ? variants : 3 ), sign = s.rng() < 0.5 ? 1 : - 1, t = jog( s, loose[ 2 ] );
				const place = from( from( at, Y, high / 2 + jog( s, 0.3 * loose[ 0 ] ) ), along, jog( s, loose[ 0 ] ), out, - ( end ? long : deep ) / 2 + jog( s, loose[ 1 ] ) ), lean: Vec = [ along[ 0 ] + t * out[ 0 ], 0.4 * jog( s, loose[ 2 ] ), along[ 2 ] + t * out[ 2 ] ], up: Vec = [ jog( s, loose[ 2 ] ) * out[ 0 ], s.rng() < 0.6 ? 1 : - 1, jog( s, loose[ 2 ] ) * out[ 2 ] ];
				s.place( one, place, end ? [ sign * ( out[ 0 ] + t * along[ 0 ] ), 0, sign * ( out[ 2 ] + t * along[ 2 ] ) ] : [ sign * lean[ 0 ], sign * lean[ 1 ], sign * lean[ 2 ] ], up, { older: jog( s, older ) } );

			}
			// (the mortar behind them is cut wherever an opening begins or ends)
			const [ wide, tall, thick ] = bed.size, levels = levelsOf( chain, y, y + room, tall );
			for ( let k = 1; k < levels.length; k ++ ) { const low = levels[ k - 1 ], each = levels[ k ] - low; for ( const { at, along, out, long: l, row: turn } of slabsOf( chain, low, each, wide, inset + back, 0.004 ) ) s.place( block( s, 'joints', { ...bed, size: [ tidy( Math.min( wide, Math.floor( l / 0.02 ) * 0.02 ) ), tidy( each ), thick ] }, 2 ), from( from( at, Y, each / 2 ), out, - thick / 2 - 0.0012 * ( turn % 2 ) ), along, Y ); }
			if ( coat ) for ( const f of facesOf( chain, y, y + room, inset ) ) covered( s, coat, f );
			y += room;

		}
		for ( const r of chain ) for ( const h of r.holes ?? [] ) closed( s, r, h, lintel, voussoir, bands[ bands.length - 1 ].bed );
		if ( sill ) for ( const r of chain ) for ( const h of r.holes ?? [] ) if ( h.foot > sill.high && ( h.ring || h.rise ) ) { const l = Math.hypot( r.to[ 0 ] - r.from[ 0 ], r.to[ 2 ] - r.from[ 2 ] ), d: Vec = [ ( r.to[ 0 ] - r.from[ 0 ] ) / l, 0, ( r.to[ 2 ] - r.from[ 2 ] ) / l ]; s.place( block( s, 'sill', { ...sill.block, size: [ tidy( round( h.wide + 0.15, 0.02 ) ), sill.high - 0.004, tidy( r.thick + 2 * sill.out ) ] }, 2 ), from( from( r.from, d, h.at ), Y, h.foot - sill.high / 2 ), d, Y ); }

	}

}

/** Lays a coat on one face of a wall. */
function covered( s: Structure, coat: Coat, { at, along, out, long, low, high, past }: WallFace ): void {

	// (it is seen from as far as the blocks and has nothing on it as fine as their edges)
	const n = { ...coat, fine: coat.fine * 1.4 * ( s.bearing.coarse ?? 1 ) }, wide = tidy( long ), tall = tidy( high - low ), told = Array.from( { length: 96 }, ( _, k ) => { const x = ( k % 12 - 5.5 ) / 12 * long, y = low + ( Math.floor( k / 12 ) + 0.5 ) / 8 * ( high - low ); return Math.round( Math.max( - 0.5, Math.min( 0.5, past( x, y ) ) ) * 200 ); } ).join( ' ' );
	// (its z runs down; near the ground the splashing rain takes it sooner)
	// (the wall's shape stands in the part's name: another shape is another part)
	s.place( s.kind( 'coat', [ wide, tall, told ], 2, ( mesh, own ) => growCoat( mesh, n, wide, tall, own, ( _x, z ) => 0.4 * Math.max( 0, 1 - ( low + tall / 2 - z ) / 0.7 ), ( x, z ) => past( - x, low + tall / 2 - z ) ), n ), from( at, Y, tall / 2 ), [ - along[ 0 ], - along[ 1 ], - along[ 2 ] ], out );

}

/** What carries a wall over an opening: a beam, or a ring of blocks on edge. */
function closed( s: Structure, r: Stretch, { at, wide, head, rise = 0, ring = 0, rests = 0 }: Hole, lintel: Timber, voussoir: Block, bed: Block ): void {

	if ( ! ring ) return;
	const l = Math.hypot( r.to[ 0 ] - r.from[ 0 ], r.to[ 2 ] - r.from[ 2 ] ), d: Vec = [ ( r.to[ 0 ] - r.from[ 0 ] ) / l, 0, ( r.to[ 2 ] - r.from[ 2 ] ) / l ], out: Vec = [ d[ 2 ], 0, - d[ 0 ] ], middle = from( r.from, d, at );
	if ( ! rise ) { s.place( timber( s, 'lintel', { ...lintel, size: [ tidy( round( wide + 2 * rests - 0.01, 0.02 ) ), tidy( ring - 0.006 ), tidy( r.thick - 0.012 ) ] }, 2 ), from( middle, Y, head + ring / 2 ), d, Y ); return; }
	const R = ( wide * wide / 4 + rise * rise ) / 2 / rise, centre = from( middle, Y, head + rise - R ), half = Math.asin( Math.min( 1, wide / 2 / R ) ), [ , tall ] = voussoir.size, n = Math.max( 3, Math.round( 2 * half * R / ( tall + 0.004 ) ) ), deep = tidy( r.thick / 2 - 0.002 );
	for ( let k = 0; k < n; k ++ ) for ( const e of [ - 1, 1 ] ) {

		const a = - half + 2 * half * ( k + 0.5 ) / n, away: Vec = [ d[ 0 ] * Math.sin( a ), Math.cos( a ), d[ 2 ] * Math.sin( a ) ], beside: Vec = [ d[ 0 ] * Math.cos( a ), - Math.sin( a ), d[ 2 ] * Math.cos( a ) ];
		s.place( block( s, 'voussoir', { ...voussoir, size: [ ring, tall, deep ] }, 6 ), from( from( centre, away, R + ring / 2 + jog( s, 0.001 ) ), out, e * r.thick / 4 ), from( away, beside, jog( s, 0.004 ), out, jog( s, 0.004 ) ), beside, { older: jog( s, 0.15 ) } );

	}
	// (what shows between them, where the ring is wider outside than inside)
	const steps = Math.max( 2, Math.round( 2 * half * R / 0.2 ) );
	for ( let k = 0; k < steps; k ++ ) { const a = - half + 2 * half * ( k + 0.5 ) / steps, away: Vec = [ d[ 0 ] * Math.sin( a ), Math.cos( a ), d[ 2 ] * Math.sin( a ) ], beside: Vec = [ d[ 0 ] * Math.cos( a ), - Math.sin( a ), d[ 2 ] * Math.cos( a ) ]; s.place( block( s, 'joints', { ...bed, size: [ tidy( round( 2 * half * ( R + ring ) / steps + 0.03, 0.02 ) ), tidy( ring - 0.012 ), tidy( r.thick - 0.012 ) ] }, 1 ), from( centre, away, R + ring / 2 ), beside, away ); }

}
