// What stands beside houses or is part of many: a row of arches on posts, a bridge, the arms of a windmill, a
// wheel in a mill race, a hall that is all posts, a roof by itself.
//
// Each gives back a skeleton like any house, so that one list of materials serves both, and several are put
// together into a building ( together, married ).
import { type Vec, along as moved, cross, UP } from '../../vegetation/grown/Axis.ts';
import type { ArchShape } from './Arches.ts';
import { type Roofing, carried, roofing } from './Carried.ts';
import type { Hole } from './Courses.ts';
import type { Corner } from './Roof.ts';
import { type Bar, type Skeleton, type Wall, bones, together } from './Skeleton.ts';

/** A roof over a ring, with what carries it, and nothing under it. */
export function roofed( corners: readonly Corner[], high: number, plan: Roofing ): Skeleton { const { roof, bars, posts } = roofing( corners, high, plan ); return bones( { roofs: [ roof ], bars, posts } ); }

export interface Arcade {
	/** how many arches, how high the posts are under them, how far a wall goes up over their feet, how thick it is */
	n: number;
	spring: number;
	head: number;
	thick: number;
	/** how broad what is left between two arches is where they spring; how thick a post is ( its radius ); how many stand behind one another */
	between: number;
	post: number;
	deep?: number;
	arch?: ArchShape;
	/** a share of an arch's breadth */
	rise?: number;
	ring?: number;
	/** no post stands at an end, where a wall is */
	ends?: readonly [ boolean, boolean ];
	of?: string;
	posts?: string;
	opens?: string;
}
/** Arches on posts from one place to another; one looks at it with the first to the left. */
export function arcade( from: Vec, to: Vec, { n, spring, head, thick, between, post, deep = 1, arch = 'arc', rise = 0.5, ring = 0.22, ends = [ true, true ], of = 'arcade', posts = 'column', opens }: Arcade ): Skeleton {

	const long = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), d: Vec = [ ( to[ 0 ] - from[ 0 ] ) / long, 0, ( to[ 2 ] - from[ 2 ] ) / long ], out = cross( d, UP ), each = long / n, wide = each - between, foot = moved( from, UP, spring );
	const holes = Array.from( { length: n }, ( _, k ): Hole => ( { at: ( k + 0.5 ) * each, wide, foot: 0, head: 0, rise: rise * wide, ring, arch } ) );
	return bones( {
		walls: [ { as: 'wall', of, from: foot, to: moved( to, UP, spring ), thick, out, head: [ [ 0, head - spring ], [ long, head - spring ] ], holes } ],
		posts: Array.from( { length: n + 1 }, ( _, k ) => k ).filter( ( k ) => k > 0 && k < n || ends[ k ? 1 : 0 ] ).flatMap( ( k ) => Array.from( { length: deep }, ( _, j ) => { const at = moved( moved( from, d, k * each ), out, deep === 1 ? 0 : ( j / ( deep - 1 ) - 0.5 ) * ( thick - 2.2 * post ) ); return { of: posts, foot: at, head: moved( at, UP, spring ), radius: post, corner: false, way: d }; } ) ),
		openings: opens ? holes.map( ( hole ) => ( { as: opens, at: moved( moved( foot, d, hole.at ), out, thick / 2 ), along: d, out, thick, hole, of } ) ) : [],
	} );

}

export interface BridgePlan {
	/** how wide each arch is, from the left, and how thick what stands between two is; the first and the last of these are the abutments */
	spans: readonly number[];
	piers: readonly number[];
	/** how wide the road is with its parapets, how high these are over it and how thick */
	wide: number;
	parapet: { high: number; thick: number };
	/** how high the arches spring over the ground they stand on, how high the road lies at its two ends, and how much of it lies over an arch's stones */
	spring: number;
	ends: number;
	over: number;
	arch?: ArchShape;
	rise?: number;
	ring?: number;
	/** openings over the piers for a high flood: how wide, how high they begin over the springing and how high their straight part is */
	floods?: { wide: number; foot: number; high: number };
	/** how high the cutwaters go before each pier, and how steep their heads are, degrees */
	waters?: { high: number; pitch: number };
}
/** A bridge of several arches along x, its middle at 0, the road rising to where the arches ask for it. */
export function bridge( { spans, piers, wide, parapet, spring, ends, over, arch = 'arc', rise = 0.5, ring = 0.45, floods, waters }: BridgePlan ): Skeleton {

	const long = [ ...spans, ...piers ].reduce( ( a, b ) => a + b, 0 ), holes: Hole[] = [], stands: number[] = [];
	let s = 0;
	piers.forEach( ( p, i ) => {

		stands.push( s + p / 2 );
		if ( floods && i && i < piers.length - 1 ) holes.push( { at: s + p / 2, wide: floods.wide, foot: spring + floods.foot, head: spring + floods.foot + floods.high, rise: floods.wide / 2, ring: 0.6 * ring, arch: 'arc' } );
		s += p;
		if ( i < spans.length ) { holes.push( { at: s + spans[ i ] / 2, wide: spans[ i ], foot: 0, head: spring, rise: rise * spans[ i ], ring, arch } ); s += spans[ i ]; }

	} );
	// (the road is the tightest line over all of them that nowhere turns up again)
	const asks = [ [ 0, ends ] as const, ...holes.map( ( h ) => [ h.at, h.head + h.rise! + h.ring! + over ] as const ), [ long, ends ] as const ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), road: Array<readonly [ number, number ]> = [];
	for ( const p of asks ) { while ( road.length > 1 ) { const [ a, b ] = road.slice( - 2 ); if ( ( b[ 1 ] - a[ 1 ] ) * ( p[ 0 ] - a[ 0 ] ) <= ( p[ 1 ] - a[ 1 ] ) * ( b[ 0 ] - a[ 0 ] ) ) road.pop(); else break; } road.push( p ); }
	const leaf = ( z: number, thick: number, up: number, of: string ): Wall => ( { as: up ? 'parapet' : 'wall', of, from: [ - long / 2, 0, z ], to: [ long / 2, 0, z ], thick, out: [ 0, 0, 1 ], head: road.map( ( [ a, h ] ) => [ a, h + up ] as const ), holes } ), { high, thick } = parapet, back = ( w: Wall ): Wall => ( { ...w, from: w.to, to: w.from, out: [ 0, 0, - 1 ], head: [ ...w.head ].reverse().map( ( [ a, h ] ) => [ long - a, h ] as const ), holes: w.holes!.map( ( h ) => ( { ...h, at: long - h.at } ) ) } );
	const out = bones( { walls: [ leaf( ( wide - thick ) / 2, thick, high, 'spandrel' ), leaf( 0, wide - 2 * thick, 0, 'core' ), back( leaf( - ( wide - thick ) / 2, thick, high, 'spandrel' ) ) ] } );
	// (its road is laid like the side of a roof that goes in along it)
	out.roofs.push( { of: 'road', closing: 'lean', purlins: [], rafter: 0, thick: 0.05, sides: [ { at: [ - long / 2, 0, 0 ], along: [ 0, 0, 1 ], half: wide / 2 - thick, rise: road.map( ( [ a, h ] ) => [ a, h ] as const ), top: long, ends: [ { over: 0 }, { over: 0 } ], sweep: { out: 0, up: 0, reach: 0 }, lifted: { corner: 0, over: 1 }, single: true } ] } );
	if ( ! waters ) return out;
	return together( out, ...stands.slice( 1, - 1 ).flatMap( ( at, i ) => [ 1, - 1 ].map( ( e ) => { const p = piers[ i + 1 ] / 2 - 0.03, x = at - long / 2, z = e * wide / 2, on: Corner[] = [ [ x - e * p, z ], [ x, z + e * p ], [ x + e * p, z ], [ x, z - e * p ] ]; return together( carried( { on, of: [ 'water', 'water', null, null ], thick: 0.5, storeys: [ { high: waters.high } ] } ), roofed( on, waters.high - 0.14, { closing: { as: 'hips' }, pitch: waters.pitch, eave: 0.01, rafter: 0.02, cover: 0.12, of: 'cap' } ) ); } ) ) );

}

/** A straight piece by its two ends, as broad and as thick as it is seen from `off`. */
const piece = ( of: string, from: Vec, to: Vec, high: number, wide: number, off?: Vec, more: Partial<Bar> = {} ): Bar => ( { as: 'strut', of, from, to, high, wide, ...off ? { off } : {}, ...more } );

/** Four arms with their lattice before a mill, turned by so much ( radians ): the middle of the hub, the way it looks; `long` from the hub to an arm's end, `wide` the lattice, which begins at `from`, a bar every so far. */
export function sails( at: Vec, out: Vec, { long, wide, from = 1.6, every = 0.42, turn = Math.PI / 4 }: { long: number; wide: number; from?: number; every?: number; turn?: number } ): Skeleton {

	const side = cross( UP, out ), bars: Bar[] = [ piece( 'shaft', moved( at, out, - 1.2 ), moved( at, out, 0.5 ), 0.42, 0.42 ) ];
	for ( let k = 0; k < 4; k ++ ) {

		// (two stocks go through the shaft one behind the other)
		const a = turn + k * Math.PI / 2, u: Vec = moved( moved( [ 0, 0, 0 ], side, Math.cos( a ) ), UP, Math.sin( a ) ), v: Vec = moved( moved( [ 0, 0, 0 ], side, - Math.sin( a ) ), UP, Math.cos( a ) ), foot = moved( at, out, 0.12 + 0.2 * ( k % 2 ) ), P = ( r: number, b: number, o = 0 ) => moved( moved( moved( foot, u, r ), v, b ), out, o );
		if ( k < 2 ) bars.push( piece( 'stock', P( - 0.55 * long, 0 ), P( 0.55 * long, 0 ), 0.24, 0.2, v ) );
		bars.push( piece( 'whip', P( 0.12 * long, 0, 0.16 ), P( long, 0, 0.16 ), 0.13, 0.11, v ) );
		const n = Math.round( ( long - from ) / every );
		for ( let i = 0; i <= n; i ++ ) bars.push( piece( 'sail bar', P( from + ( long - from ) * i / n, - 0.14 * wide, 0.16 ), P( from + ( long - from ) * i / n, 0.86 * wide, 0.16 - 0.12 * wide ), 0.05, 0.035, u ) );
		for ( const b of [ 0.42, 0.85 ] ) bars.push( piece( 'sail lath', P( from, b * wide, 0.19 - 0.12 * b * wide ), P( long, b * wide, 0.19 - 0.12 * b * wide ), 0.045, 0.025, v ) );

	}
	return bones( { bars } );

}

/** A wheel in a mill race, its axle along `along`: two rims, spokes from the axle to both, and boards between them that the water strikes; or, `treads`, that lie along the rims for whoever walks inside. */
export function wheel( at: Vec, along: Vec, { radius, wide, n = 24, spokes = 8, treads = false }: { radius: number; wide: number; n?: number; spokes?: number; treads?: boolean } ): Skeleton {

	const side = cross( UP, along ), bars: Bar[] = [ piece( 'axle', moved( at, along, - wide / 2 - 0.9 ), moved( at, along, wide / 2 + 0.6 ), 0.44, 0.44 ) ], P = ( r: number, a: number, o: number ) => moved( moved( moved( at, side, r * Math.cos( a ) ), UP, r * Math.sin( a ) ), along, o ), way = ( a: number ): Vec => moved( moved( [ 0, 0, 0 ], side, Math.cos( a ) ), UP, Math.sin( a ) );
	for ( let k = 0; k < n; k ++ ) {

		const a = 2 * Math.PI * k / n, b = 2 * Math.PI * ( k + 1 ) / n;
		for ( const e of [ - 1, 1 ] ) bars.push( piece( 'rim', P( radius - 0.16, a, e * wide / 2 ), P( radius - 0.16, b, e * wide / 2 ), 0.2, 0.09, way( ( a + b ) / 2 ) ) );
		bars.push( treads ? piece( 'tread', P( radius - 0.05, ( a + b ) / 2, - wide / 2 ), P( radius - 0.05, ( a + b ) / 2, wide / 2 ), 0.035, 1.9 * ( radius - 0.05 ) * Math.sin( Math.PI / n ), way( ( a + b ) / 2 ) ) : piece( 'paddle', P( radius - 0.05, a, - wide / 2 ), P( radius - 0.05, a, wide / 2 ), 0.42, 0.035, way( a ) ) );

	}
	for ( let k = 0; k < spokes; k ++ ) { const a = 2 * Math.PI * ( k + 0.5 ) / spokes; for ( const e of [ - 1, 1 ] ) bars.push( piece( 'spoke', P( 0.15, a, e * ( wide / 2 - 0.1 ) ), P( radius - 0.2, a, e * ( wide / 2 - 0.1 ) ), 0.14, 0.1, along ) ); }
	return bones( { bars } );

}

/** Posts along the sides of a ring that carry a plate, each with braces to both sides and one inward if there is something to carry there: a market hall, the open ground floor under a house. `bays`: how many to each side, 0 for none; `foot`: what the posts stand on. */
export function postedHall( corners: readonly Corner[], high: number, { bays, post, plate, brace, foot = 0, of = 'post' }: { bays: readonly number[]; post: number; plate: readonly [ high: number, wide: number ]; brace: { high: number; size: readonly [ number, number ]; bow?: number }; foot?: number; of?: string } ): Skeleton {

	const out = bones(), n = corners.length, top = high - plate[ 0 ];
	corners.forEach( ( [ x, z ], i ) => {

		const [ u, w ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, w - z ), d: Vec = [ ( u - x ) / l, 0, ( w - z ) / l ], count = bays[ i % bays.length ], inward = cross( UP, d );
		if ( ! count ) return;
		const at = ( k: number ): Vec => { const s = Math.min( l - post, Math.max( post, k * l / count ) ); return [ x + d[ 0 ] * s + inward[ 0 ] * post, 0, z + d[ 2 ] * s + inward[ 2 ] * post ]; };
		out.bars.push( { as: 'beam', of: 'plate', from: [ x + d[ 0 ] * 0.01 + inward[ 0 ] * post, high - plate[ 0 ] / 2, z + d[ 2 ] * 0.01 + inward[ 2 ] * post ], to: [ u - d[ 0 ] * 0.01 + inward[ 0 ] * post, high - plate[ 0 ] / 2, w - d[ 2 ] * 0.01 + inward[ 2 ] * post ], high: plate[ 0 ], wide: plate[ 1 ] } );
		for ( let k = 0; k <= count; k ++ ) {

			const p = at( k ), base = moved( p, UP, foot );
			// (a corner's post belongs to the side that begins there)
			if ( k < count || ! bays[ ( i + 1 ) % n % bays.length ] ) out.posts.push( { of, foot: base, head: moved( p, UP, top ), radius: post, corner: k === 0 || k === count, way: d } );
			for ( const e of [ - 1, 1 ] ) { if ( e < 0 ? ! k : k === count ) continue; const h = brace.high, r = Math.min( 0.85 * h, 0.46 * l / count ), a = moved( moved( p, UP, top - h ), d, e * 0.6 * post ), b = moved( moved( p, UP, top - 0.02 ), d, e * ( r + 0.6 * post ) ), m = Math.hypot( r, h ), q: Vec = moved( moved( [ 0, 0, 0 ], d, - e * h / m ), UP, r / m ); out.bars.push( { as: 'strut', of: 'brace', from: a, to: b, high: brace.size[ 0 ], wide: brace.size[ 1 ], bow: ( brace.bow ?? 0.12 ) * h, off: q } ); }

		}

	} );
	return out;

}
