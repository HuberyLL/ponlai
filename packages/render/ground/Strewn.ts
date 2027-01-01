// The stones that lie on loose ground, laid from the largest down: few large, many small, each at rest on the
// ground or on larger ones and part sunk. One that comes down on the side of a larger one slides off it until something
// holds it; else it would hang there with nothing below.
//
// A stone's place depends on the seed, the land and the larger stones near it, so any part of the ground may be
// laid alone. Stones longer than about two centimetres are stones, grown as rock is (Stones.ts); what is smaller
// is in the ground's own grain (Grain.ts).
import { noise3 } from '../util/noise.ts';
import { type Stone, halfOf } from './Body.ts';
import { type Site, type Where, share } from './Land.ts';
import { chance } from './Mass.ts';

/** Stones of one kind on the ground. */
export interface StoneSet {
	/** the kind's name; it is grown at each of these lengths, metres, `each` different stones a length */
	kind: string;
	grown: readonly number[];
	each: number;
	/** the kind of rock it has broken off: it counts as near the foot of that alone */
	rock?: string;
	/** the surfaces it lies on, by name (without it: all of them), and what the place is like */
	on?: readonly string[];
	lies?: Where;
	/** the largest one's length and the smallest one's, metres */
	size: readonly [ number, number ];
	/** the share of the ground the largest cover where they lie, and how many there are of half a length for each
	 * of the whole: at 4 every size covers as much */
	cover: number;
	more: number;
	/** the length of the patches they come in, metres, and how strongly: 0 evenly, 1 bare beside full */
	gather: readonly [ number, number ];
	/** the least and the most of a stone's height that is in the ground */
	sunk: readonly [ number, number ];
	/** how far one may stand over another: 0 none does, 1 heaped */
	heaped: number;
	/** the share of them left where the ground is trodden; feet kick the rest aside */
	trod?: number;
}

/** A stone at rest: which of its set, where its middle is, metres, how it is turned and leant, radians, and its size
 * against the one grown. */
export interface Laid {
	set: number;
	/** which of the set's grown lengths, and which stone of that length */
	length: number;
	which: number;
	x: number;
	y: number;
	z: number;
	turn: number;
	lean: readonly [ number, number ];
	scale: number;
	/** half its length, height and breadth, metres */
	half: readonly [ number, number, number ];
	/** how wet its place is, and the height up to which the stone is, metres: what stands out of the water is dry on top */
	wet: number;
	line: number;
}

/** The ground as the stones see it. */
export interface Under {
	/** the names of its surfaces, how much there is of each at a place, and what that place is like */
	names: readonly string[];
	shares( x: number, z: number, out: Float64Array ): Site;
	/** how much of a kind of stone the scene asks for there itself, if it does */
	asked( kind: string, x: number, z: number ): number;
	/** how near the foot of a kind of rock a place is, 0 to 1 */
	foot( rock: string, at: Site ): number;
	/** its height, metres, how far off the nearest rock a stone may not stand in is, and how wet a height is there */
	base( x: number, z: number ): number;
	clear( x: number, y: number, z: number ): number;
	wet( x: number, y: number, z: number ): number;
}

const mix = ( a: number, b: number ): number => {

	let h = Math.imul( a ^ b, 0x9E3779B1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
	return ( h ^ ( h >>> 13 ) ) | 0;

};

/** The seed of one of the grown stones of a set. */
export const stoneSeed = ( set: number, length: number, which: number ): number => 1 + set * 97 + length * 31 + which;

// (a stone's faces cut into the round body its numbers give: across its middle it is about this much of that; each size is
// this much of the one before, so half is a little over two sizes down)
const FULL = 0.8, NEXT = 0.72;

/** The slope on which a stone still lies still, metres a metre, and how much of its height it sits down into what it lies on,
 * neither being as smooth as it is reckoned here. */
const HOLDS = 0.45, SITS = 0.1;

type Near = ( x: number, z: number, r: number ) => Set<Laid>;
type Slid = Laid & { key: number; slid: boolean };

export class Strewn {

	private readonly sets: readonly StoneSet[];
	private readonly kinds: readonly Stone[];
	private readonly seed: number;
	private readonly s: number;
	private readonly under: Under;
	private readonly on: ( readonly number[] | null )[];
	private readonly shares: Float64Array;

	/** `kinds` are the stones' bodies, one for each set. */
	constructor( sets: readonly StoneSet[], kinds: readonly Stone[], seed: number, under: Under ) {

		this.sets = sets;
		this.kinds = kinds;
		this.seed = seed;
		this.s = chance( seed, 5 ) * 100;
		this.under = under;
		this.on = sets.map( ( s ) => s.on ? s.on.map( ( name ) => under.names.indexOf( name ) ).filter( ( k ) => k >= 0 ) : null );
		this.shares = new Float64Array( under.names.length );

	}

	/** The stones that lie in a box, x0, x1, z0, z1. */
	laid( box: readonly [ number, number, number, number ] ): Laid[] {

		const classes: { set: number; length: number; cover: number }[] = [];
		this.sets.forEach( ( s, set ) => {

			for ( let length = s.size[ 0 ], k = 0; length >= s.size[ 1 ]; length *= NEXT, k ++ ) classes.push( { set, length, cover: s.cover * ( s.more / 4 ) ** ( k * 0.474 ) } );

		} );
		classes.sort( ( a, b ) => b.length - a.length );
		if ( classes.length === 0 ) return [];
		// (every size's own squares for the ones already laid: a stone looks among those no smaller than itself only)
		const grids: { cell: number; most: number; kept: Map<number, Laid[]> }[] = [], out: Laid[] = [];
		const near: Near = ( x, z, r ) => {

			const found = new Set<Laid>();
			for ( const { cell, most, kept } of grids ) {

				const R = r + most;
				for ( let i = Math.floor( ( x - R ) / cell ); i <= Math.floor( ( x + R ) / cell ); i ++ ) for ( let j = Math.floor( ( z - R ) / cell ); j <= Math.floor( ( z + R ) / cell ); j ++ ) for ( const s of kept.get( i * 65536 + j ) ?? [] ) if ( Math.abs( s.x - x ) < R && Math.abs( s.z - z ) < R ) found.add( s );

			}
			return found;

		};
		for ( let c = 0; c < classes.length; c ++ ) {

			// (what lies outside the box still keeps a smaller one inside from its place)
			const { set, length, cover } = classes[ c ], g = length * 0.95, margin = 3 * length + 0.3, laid: Slid[] = [];
			for ( let i = Math.floor( ( box[ 0 ] - margin ) / g ); i <= ( box[ 1 ] + margin ) / g; i ++ ) for ( let j = Math.floor( ( box[ 2 ] - margin ) / g ); j <= ( box[ 3 ] + margin ) / g; j ++ ) {

				const s = this.place( set, length, cover, g, mix( mix( mix( this.seed, 977 + c * 131 + set ), i ), j ), i, j, near );
				if ( s ) laid.push( s );

			}
			if ( laid.length === 0 ) continue;
			// (stones of one size do not see each other: they keep to their own squares, and where two have slid together the one
			// with the lower key stays, whichever was laid first)
			const kept = new Map<number, Laid[]>(), all = new Map<number, Slid[]>(), most = laid.reduce( ( r, s ) => Math.max( r, s.half[ 0 ], s.half[ 2 ] ), 0 ), cell = Math.max( 2 * most, 0.02 );
			const square = ( s: Laid ): number => Math.floor( s.x / cell ) * 65536 + Math.floor( s.z / cell ), into = <T>( map: Map<number, T[]>, k: number, s: T ): void => { const l = map.get( k ); if ( l ) l.push( s ); else map.set( k, [ s ] ); };
			for ( const s of laid ) into( all, square( s ), s );
			for ( const s of laid ) {

				const k = square( s ), r = Math.max( s.half[ 0 ], s.half[ 2 ] );
				let stays = true;
				for ( let a = - 1; a < 2 && stays; a ++ ) for ( let b = - 1; b < 2 && stays; b ++ ) for ( const o of all.get( k + a * 65536 + b ) ?? [] ) if ( o.key < s.key && ( o.slid || s.slid ) && Math.abs( o.y - s.y ) < 0.8 * ( o.half[ 1 ] + s.half[ 1 ] ) && Math.hypot( o.x - s.x, o.z - s.z ) < 0.4 * ( o.half[ 0 ] + o.half[ 2 ] + s.half[ 0 ] + s.half[ 2 ] ) ) stays = false;
				if ( ! stays ) continue;
				into( kept, k, s );
				if ( s.x > box[ 0 ] - r && s.x < box[ 1 ] + r && s.z > box[ 2 ] - r && s.z < box[ 3 ] + r ) out.push( s );

			}
			grids.push( { cell, most, kept } );

		}
		return out;

	}

	private place( set: number, length: number, cover: number, g: number, key: number, i: number, j: number, near: Near ): Slid | null {

		const n = this.sets[ set ], { under } = this;
		let x = ( i + 0.5 + 0.55 * ( chance( key, 1 ) - 0.5 ) ) * g, z = ( j + 0.5 + 0.55 * ( chance( key, 2 ) - 0.5 ) ) * g;
		const s = this.s + set * 9.1, pick = chance( key, 3 );
		// (a stone fills a little over half of its square)
		let here = cover / 0.55;
		if ( n.gather[ 1 ] > 0 ) here *= Math.max( 0, 1 + 2.6 * n.gather[ 1 ] * noise3( x / n.gather[ 0 ] + s, s, z / n.gather[ 0 ] - s ) );
		if ( pick >= here ) return null;
		const site = under.shares( x, z, this.shares ), on = this.on[ set ];
		if ( n.rock ) site.foot = under.foot( n.rock, site );
		let room = on ? on.reduce( ( a, k ) => a + this.shares[ k ], 0 ) : 1;
		if ( n.lies ) room *= share( n.lies, site );
		here *= Math.max( room, under.asked( n.kind, x, z ) ) * ( 1 - ( 1 - ( n.trod ?? 0 ) ) * site.walked );
		if ( pick >= here ) return null;
		// which of the grown ones: the length nearest to its own
		const L = length * ( 0.84 + 0.36 * chance( key, 4 ) );
		let which = 0;
		for ( let k = 1; k < n.grown.length; k ++ ) if ( Math.abs( Math.log( n.grown[ k ] / L ) ) < Math.abs( Math.log( n.grown[ which ] / L ) ) ) which = k;
		const v = Math.floor( chance( key, 5 ) * n.each ), one = halfOf( this.kinds[ set ], stoneSeed( set, which, v ) ), scale = L / n.grown[ which ], unit = n.grown[ which ] / 2 / this.kinds[ set ].half[ 0 ] * scale;
		const half = [ one[ 0 ] * unit * FULL, one[ 1 ] * unit * 0.95, one[ 2 ] * unit * FULL ] as const, r = ( half[ 0 ] + half[ 2 ] ) / 2, turn = chance( key, 6 ) * Math.PI * 2;
		let ground = under.base( x, z );
		if ( under.clear( x, ground, z ) < 0.6 * r ) return null;
		// (as far round it as it may slide)
		const others = [ ...near( x, z, 3 * r ) ], close = 1 - 0.5 * n.heaped;
		for ( const o of others ) if ( Math.hypot( o.x - x, o.z - z ) < close * ( r + ( o.half[ 0 ] + o.half[ 2 ] ) / 2 ) ) return null;
		const top = ( X: number, Z: number ): number => {

			let y = - Infinity;
			for ( const o of others ) {

				const c = Math.cos( o.turn ), t = Math.sin( o.turn ), a = ( ( X - o.x ) * c - ( Z - o.z ) * t ) / o.half[ 0 ], b = ( ( X - o.x ) * t + ( Z - o.z ) * c ) / o.half[ 2 ], e = 1 - a * a - b * b;
				if ( e > 0 ) y = Math.max( y, o.y + o.half[ 1 ] * Math.sqrt( e ) );

			}
			return y;

		};
		// at rest: as low as the ground and the larger stones let its under side come, and where that is no steeper than it holds
		const sunk = n.sunk[ 0 ] + ( n.sunk[ 1 ] - n.sunk[ 0 ] ) * chance( key, 7 ), sits = SITS * half[ 1 ];
		let low = ground + half[ 1 ] * ( 1 - 2 * sunk );
		const rest = ( X: number, Z: number ): number => {

			let y = low;
			for ( let k = 0; k < 9; k ++ ) {

				const a = k * 0.785398, d = k === 8 ? 0 : 0.62;
				y = Math.max( y, top( X + Math.cos( a ) * d * r, Z + Math.sin( a ) * d * r ) + half[ 1 ] * Math.sqrt( 1 - d * d ) - sits );

			}
			return y;

		};
		let y = rest( x, z ), slid = false;
		const x0 = x, z0 = z, e = 0.2 * r;
		for ( let k = 0, step = 0.35 * r; y > low; k ++, step *= 0.9 ) {

			const a = ( rest( x + e, z ) - rest( x - e, z ) ) / 2 / e, b = ( rest( x, z + e ) - rest( x, z - e ) ) / 2 / e, l = Math.hypot( a, b );
			if ( l < HOLDS ) break;
			if ( k === 12 ) return null;
			x -= a / l * step;
			z -= b / l * step;
			y = rest( x, z );
			slid = true;

		}
		if ( slid ) {

			if ( Math.hypot( x - x0, z - z0 ) > 2 * r || under.clear( x, y, z ) < 0.6 * r ) return null;
			const now = under.base( x, z );
			low += now - ground;
			ground = now;
			y = rest( x, z );

		}
		if ( y - low > half[ 1 ] * 2.4 * n.heaped + 1e-6 ) return null;
		// leaning with what it lies on, which is nothing that stands higher than its own middle
		const f = 0.7 * r, up = ( X: number, Z: number ): number => Math.max( under.base( X, Z ), Math.min( y, top( X, Z ) ) );
		const lean = [ up( x + f, z ) - up( x - f, z ), up( x, z + f ) - up( x, z - f ) ].map( ( d, k ) => Math.max( - 0.7, Math.min( 0.7, Math.atan2( d, 2 * f ) * 0.85 + 0.24 * ( chance( key, 8 + k ) - 0.5 ) ) ) );
		// how far up it is wet: where it is so at its foot, by halves up to the height where it no longer is
		const foot = Math.max( ground, y - half[ 1 ] ), wet = under.wet( x, foot, z ), all = y + 2 * half[ 1 ];
		let line = all;
		if ( wet > 0.5 && under.wet( x, y + half[ 1 ], z ) <= 0.5 ) {

			let a = foot, b = y + half[ 1 ];
			for ( let k = 0; k < 6; k ++ ) if ( under.wet( x, line = ( a + b ) / 2, z ) > 0.5 ) a = line; else b = line;

		}
		return { set, length: which, which: v, x, y, z, turn, lean: [ lean[ 0 ], lean[ 1 ] ], scale, half, wet, line, key, slid };

	}

}
