// Ways for the stems of wood that the lines of a shape do not give: round its limbs, as a vine winds round what it climbs, or
// through the middle of it. They are found once, when an energy is held, on the shape as it is first told, and each point of
// one is kept beside the nearest point of the shape's lines: where that goes, it goes too (woodgrows.wgsl `trodAt`).
import { cross, unit, type Vec } from '../../light/Directions.ts';
import { lots, type Shape } from '../Shape.ts';

/** Numbers to a point of a way: which of the shape's points it lies beside; where, along that one's line, off it and to the side; the way off the shape there, told the same way. */
export const POINT = 8;

/** Ways one behind the other: where each begins and how many points it has; and how far one point is from the next, in the shape's own room. */
export interface Ways { points: number[]; first: number[]; many: number[]; step: number }

const dot = ( a: Vec, b: Vec ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const plus = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
const flat = ( a: Vec, n: Vec ): Vec => plus( a, n, - dot( a, n ) );

/** The way in which some vectors reach the least, as the six numbers of the sum of their squares say: for what stands off a limb, the way the limb goes. */
function least( [ xx, xy, xz, yy, yz, zz ]: readonly number[], near: Vec ): Vec {

	const all = xx + yy + zz;
	let v: Vec = plus( near, [ 0.31, 0.17, 0.23 ] );
	for ( let k = 0; k < 16; k ++ ) v = unit( [ all * v[ 0 ] - xx * v[ 0 ] - xy * v[ 1 ] - xz * v[ 2 ], all * v[ 1 ] - xy * v[ 0 ] - yy * v[ 1 ] - yz * v[ 2 ], all * v[ 2 ] - xz * v[ 0 ] - yz * v[ 1 ] - zz * v[ 2 ] ] );
	return dot( v, near ) < 0 ? [ - v[ 0 ], - v[ 1 ], - v[ 2 ] ] : v;

}

/** The points of a shape's lines, which way is off it at each and which way its line goes on; those that have left it for the air are not among those `on` it. */
class Skin {

	readonly on: number[] = [];
	private readonly cells = new Map<number, number[]>();

	constructor( private readonly shape: Shape, private readonly cell: number, clear = 0 ) {

		const { long, moments = 1, at } = shape, all: number[] = [];
		let foot = 1e6, top = - 1e6;
		for ( let k = 0; k < at.length / 3 / moments; k ++ ) {

			// (over a head the lines go straight up, and so does what is off them)
			if ( k % long === long - 1 || Math.abs( dot( this.off( k ), this.along( k ) ) ) > 0.7 ) continue;
			all.push( k );
			foot = Math.min( foot, at[ k * 3 + 1 ] );
			top = Math.max( top, at[ k * 3 + 1 ] );

		}
		for ( const k of all ) {

			if ( at[ k * 3 + 1 ] > top - clear * ( top - foot ) ) continue;
			this.on.push( k );
			const key = this.key( this.at( k ) ), there = this.cells.get( key );
			if ( there ) there.push( k ); else this.cells.set( key, [ k ] );

		}

	}

	private take( from: Float32Array, k: number ): Vec { return [ from[ k * 3 ], from[ k * 3 + 1 ], from[ k * 3 + 2 ] ]; }
	at( k: number ): Vec { return this.take( this.shape.at, k ); }
	off( k: number ): Vec { return this.take( this.shape.off, k ); }
	along( k: number ): Vec { return unit( plus( this.at( k + 1 ), this.at( k ), - 1 ) ); }
	private key( p: Vec, x = 0, y = 0, z = 0 ): number { return ( Math.floor( p[ 0 ] / this.cell ) + x + 512 ) * 1048576 + ( Math.floor( p[ 1 ] / this.cell ) + y + 512 ) * 1024 + Math.floor( p[ 2 ] / this.cell ) + z + 512; }

	/** All that lie no farther from a place than a cell is wide. */
	round( p: Vec, each: ( k: number, far: number ) => void ): void {

		for ( let c = 0; c < 27; c ++ ) for ( const k of this.cells.get( this.key( p, c % 3 - 1, Math.floor( c / 3 ) % 3 - 1, Math.floor( c / 9 ) - 1 ) ) ?? [] ) {

			const far = Math.hypot( ...plus( this.at( k ), p, - 1 ) );
			if ( far <= this.cell ) each( k, far );

		}

	}

	/** A point told beside one of the skin's own. */
	beside( k: number, p: Vec, off: Vec ): number[] {

		const along = this.along( k ), up = unit( flat( this.off( k ), along ) ), side = cross( along, up ), d = plus( p, this.at( k ), - 1 );
		return [ k, dot( d, along ), dot( d, up ), dot( d, side ), dot( off, along ), dot( off, up ), dot( off, side ), 0 ];

	}

}

/** Ways round the limbs of a shape, all the same way about, as one kind of vine winds, and each as far from the others as it finds room. `climbs`: how far it goes on along the limb, over how far it goes in all; `long`: how far that is; `clear`: what part of its height is left free at the top. */
export function windings( shape: Shape, { many, long, climbs, clear, seed }: { many: number; long: number; climbs: number; clear: number; seed: number } ): Ways {

	const step = 0.035 * Math.min( shape.size, 1 ), skin = new Skin( shape, 3.6 * step, clear ), own = lots( seed * 7349 + 11 ), ways: Ways = { points: [], first: [], many: [], step }, trodden: Vec[] = [];
	for ( let n = 0; n < many; n ++ ) {

		const free = ( p: Vec ) => trodden.reduce( ( near, q ) => Math.min( near, ( p[ 0 ] - q[ 0 ] ) ** 2 + ( p[ 1 ] - q[ 1 ] ) ** 2 + ( p[ 2 ] - q[ 2 ] ) ** 2 ), 1e6 );
		const starts = Array.from( { length: 24 }, () => skin.on[ Math.floor( own() * skin.on.length ) ] ).reduce( ( best, k ) => { const room = free( skin.at( k ) ); return room > best.room ? { k, room } : best; }, { k: skin.on[ 0 ], room: - 1 } ).k;
		let p = skin.at( starts ), off = skin.off( starts ), limb: Vec = skin.along( starts ), goes: Vec | null = null, count = 0;
		const first = ways.points.length / POINT, steep = Math.min( climbs * ( 0.7 + 0.6 * own() ), 0.98 ), wide = 1.7 * step, trail: Vec[] = [];
		for ( ; count * step <= long; count ++ ) {

			const sum = [ 0, 0, 0, 0, 0, 0 ];
			let middle: Vec = [ 0, 0, 0 ], up: Vec = [ 0, 0, 0 ], all = 0, near = - 1, nearest = 1e6;
			skin.round( p, ( k, far ) => {

				const o = skin.off( k );
				sum[ 0 ] += o[ 0 ] * o[ 0 ]; sum[ 1 ] += o[ 0 ] * o[ 1 ]; sum[ 2 ] += o[ 0 ] * o[ 2 ]; sum[ 3 ] += o[ 1 ] * o[ 1 ]; sum[ 4 ] += o[ 1 ] * o[ 2 ]; sum[ 5 ] += o[ 2 ] * o[ 2 ];
				if ( dot( o, off ) < 0.2 ) return;
				const w = Math.exp( - ( ( far / wide ) ** 2 ) );
				all += w; middle = plus( middle, skin.at( k ), w ); up = plus( up, o, w );
				if ( far < nearest ) { nearest = far; near = k; }

			} );
			if ( all < 0.4 || Math.hypot( ...up ) < 0.3 * all ) break;
			off = unit( up );
			p = plus( p, off, dot( plus( [ middle[ 0 ] / all, middle[ 1 ] / all, middle[ 2 ] / all ], p, - 1 ), off ) );
			ways.points.push( ...skin.beside( near, p, off ) );
			trail.push( p );
			limb = least( sum, limb );
			const on = unit( plus( flat( limb, off ), cross( limb, off ), Math.sqrt( 1 - steep * steep ) / steep ) );
			goes = unit( flat( goes ? plus( goes, on, 0.45 ) : on, off ) );
			p = plus( p, goes, step );

		}
		if ( count < 4 ) { ways.points.length = first * POINT; continue; }
		ways.first.push( first ); ways.many.push( count );
		trodden.push( ...trail );

	}
	return ways;

}

/** The way through the middle of a shape whose lines run side by side; what is off it there is the way in which the shape is flattest. */
export function heart( shape: Shape ): Ways {

	const { at, long, moments = 1 } = shape, lines = at.length / 3 / long / moments, skin = new Skin( shape, 1 );
	const middles = Array.from( { length: long }, ( _, k ) => { let sum: Vec = [ 0, 0, 0 ]; for ( let l = 0; l < lines; l ++ ) sum = plus( sum, skin.at( l * long + k ), 1 / lines ); return sum; } );
	const goes = unit( plus( middles[ long - 1 ], middles[ 0 ], - 1 ) ), half = long >> 1, sum = [ 0, 0, 0, 0, 0, 0 ];
	for ( let l = 0; l < lines; l ++ ) {

		const [ x, y, z ] = flat( plus( skin.at( l * long + half ), middles[ half ], - 1 ), goes );
		sum[ 0 ] += x * x; sum[ 1 ] += x * y; sum[ 2 ] += x * z; sum[ 3 ] += y * y; sum[ 4 ] += y * z; sum[ 5 ] += z * z;

	}
	// (the way it goes is no answer: along that nothing reaches at all)
	const far = sum[ 0 ] + sum[ 3 ] + sum[ 5 ], [ x, y, z ] = goes, off = least( [ sum[ 0 ] + far * x * x, sum[ 1 ] + far * x * y, sum[ 2 ] + far * x * z, sum[ 3 ] + far * y * y, sum[ 4 ] + far * y * z, sum[ 5 ] + far * z * z ], Math.abs( y ) < 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ] );
	return { points: middles.flatMap( ( p, k ) => skin.beside( Math.min( k, long - 2 ), p, off ) ), first: [ 0 ], many: [ long ], step: Math.hypot( ...plus( middles[ 1 ], middles[ 0 ], - 1 ) ) };

}
