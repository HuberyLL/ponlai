// The rock of a whole country: another kind in each region, and bodies of hard rock standing in it.
//
// What a body is worth shows once water has carried off the softer rock round it: then it stands there alone, as high as
// it reaches, straight out of level ground. A body is known by how high it reaches at each place; nothing here raises or
// cuts anything.
import type { Near as Land, Rock } from '../kernel/types.ts';
import { clamp, hash, layered, mix, noise, ramp } from '../kernel/maths.ts';
import { BEDS_OF_ONE, KINDS } from '../kernel/laid.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';
import { bedded, type BeddedNumbers } from './bedded.ts';
import { strata, type StrataNumbers } from './strata.ts';

type Plain = ( BeddedNumbers & { of: 'bedded' } ) | ( StrataNumbers & { of: 'strata' } );
type Range = [ number, number ];

export interface Bodies {
	rock: Plain;
	/** the level their feet are at, metres */
	foot: number;
	/** half their width at the foot, and how high they stand over it, metres: few come near the larger number */
	wide: Range;
	tall: Range;
	/** how much of the width the top takes up, as a share, and how the sides fall from there: - 1 steeply and then out into a wide foot, 0 evenly, as a cone's, 1 as a dome's, 2 level at first and then like a wall */
	blunt: Range;
	round: Range;
	/** how much longer than wide */
	long: Range;
	/** 0 for a round outline, 1 for a four-square one, and which way its long side or a face of it looks, degrees from east round by south; any way if that is not told */
	square?: number;
	way?: number;
	/** a bowl in its top, as wide as this share of it: a mountain that fire came out of */
	mouth?: number;
	/** how uneven the outline is, as a share of the width */
	rough: number;
	/** the upright blocks it has parted into, which each stand as high as they can: how wide they are, as a share of half its width, how much of its shape is theirs, and how much their heights differ and how deep the clefts between them go, as shares of the height. Without it a body is whole */
	parts?: { wide: number; hold: number; differ: number; cleft: number };
	/** one that stands at a place of its own, or many: about one to a square so wide, in so great a share of the squares, where the sketch says. Towards the sketch's edge they are fewer and smaller */
	at?: [ number, number ];
	apart?: number;
	share?: number;
	where?: Sketch;
	/** none of the many reaches into this: the way of a river, or land that is to stay open */
	off?: Sketch;
}

export interface CountryNumbers {
	/** the rock where no region is */
	ground: Plain;
	/** the rock of each region; the one before passes over into it at the sketch's edge */
	regions: { where: Sketch; rock: Plain }[];
	bodies: Bodies[];
	/** the share of its rubble that is carried off, 0 to 1 */
	clears: number;
}


interface Body { x: number; z: number; wide: number; tall: number; blunt: number; round: number; long: number; ax: number; az: number;
	/** how high it reaches at the middles of its blocks, once that is asked for */
	mids: Map<number, number> }
/** a body of the family `q` */
interface Near { q: number; body: Body; family: Bodies }
const STRETCH = 512;
/** What is known of the middles of so many cells a side: bit 1 of `known` says how high a body reaches there and which, bit 2 how much of each ground there is ( null: none of it in the whole block ) */
interface Block { known: Uint8Array; tops: Float64Array; kinds: Int16Array; shares: ( Float64Array | null )[] }
const BLOCK = 32;

/** What stands in the lists for a region or a family that a land has nothing of: the others keep their places, by which their lots are drawn. */
const NOWHERE: Sketch = { any: [] }, NO_ROCK: Plain = { of: 'bedded', wear: 1, stands: 1, rests: 1, clears: 0, beds: { thick: 1, differ: 0, tilt: [ 0, 0 ] } };
const NO_REGION: CountryNumbers[ 'regions' ][ number ] = { where: NOWHERE, rock: NO_ROCK }, NO_BODY: Bodies = { rock: NO_ROCK, foot: 0, wide: [ 1, 1 ], tall: [ 1, 1 ], blunt: [ 0, 0 ], round: [ 0, 0 ], long: [ 1, 1 ], rough: 0, apart: 1e5, share: 0 };
/** a list without what stands at its end for nothing: so one more family elsewhere changes nothing here */
const shortened = <T>( all: T[], none: T ): T[] => { let n = all.length; while ( n && all[ n - 1 ] === none ) n --; return all.slice( 0, n ); };

/** how far from its middle a body may reach that is so wide and so much longer, metres */
const reachOf = ( { rough, parts, square }: Bodies, wide: number, long: number ): number => 1.3 * wide * long * ( 1 + 0.4 * ( square ?? 0 ) ) * ( 1 + rough ) + ( parts?.wide ?? 0 ) * wide;

/** So much of a country as one land of a world has to do with. A body belongs to the land its middle is in. */
function within( n: CountryNumbers, land: Land ): CountryNumbers {

	return { ...n,
		regions: shortened( n.regions.map( ( r ) => { const where = land.trim( r.where ); return where ? { ...r, where } : NO_REGION; } ), NO_REGION ),
		bodies: shortened( n.bodies.map( ( f ) => {

			if ( f.at ) return land.holds( f.at ) ? f : NO_BODY;
			if ( f.where && ! land.trim( f.where ) ) return NO_BODY;
			// ( one whose middle is beyond the border may still reach over it, and what keeps it off lies as far again )
			const far = reachOf( f, f.wide[ 1 ], f.long[ 1 ] ), off = f.off && land.trim( f.off, 2 * far );
			return { ...f, ...( f.where ? { where: land.trim( f.where, far )! } : {} ), off: off ?? undefined };

		} ), NO_BODY ),
	};

}

export function country( n: CountryNumbers, seed: number ): Rock {

	const make = ( p: Plain ): Rock => p.of === 'strata' ? strata( p, seed ) : bedded( p, seed );
	const grounds = [ n.ground, ...n.regions.map( ( r ) => r.rock ) ].map( make ), hard = n.bodies.map( ( b ) => make( b.rock ) ), rocks = [ ...grounds, ...hard ];
	// ( one more, and its beds would be taken for those of what is laid on them )
	if ( rocks.length > KINDS ) throw new RangeError( `a country of ${ rocks.length } kinds of rock, of ${ KINDS } at the most` );

	const shape = ( f: Bodies, q: number, i: number, j: number, x: number, z: number, size: number ): Body => {

		const lot = ( k: number ): number => hash( i, j, 700 + 20 * q + k, seed ), s = size * lot( 0 ) * lot( 1 ), t = clamp( 0.75 * s + 0.4 * lot( 2 ) * size, 0, 1 );
		let ax = f.way === undefined ? 2 * lot( 3 ) - 1 : Math.cos( f.way * Math.PI / 180 ), az = f.way === undefined ? 2 * lot( 4 ) - 1 : Math.sin( f.way * Math.PI / 180 );
		const l = Math.max( 0.05, Math.sqrt( ax * ax + az * az ) );
		ax /= l; az /= l;
		return { x, z, wide: mix( ...f.wide, f.at ? 1 : s ), tall: mix( ...f.tall, f.at ? 1 : t ), blunt: mix( ...f.blunt, lot( 5 ) ), round: mix( ...f.round, lot( 6 ) ), long: mix( ...f.long, lot( 7 ) ), ax, az, mids: new Map() };

	};
	/** whether a body's middle or its foot, all the way round, is where none may be */
	const inTheWay = ( off: Sketch, b: Body ): boolean => {

		for ( let k = 0; k < 9; k ++ ) {

			const r = k < 8 ? b.wide * b.long : 0, a = k * Math.PI / 4;
			if ( weigh( off, b.x + r * Math.cos( a ), b.z + r * Math.sin( a ), seed ) > 0.2 ) return true;

		}
		return false;

	};
	/** the body whose middle is in a square of a family's own, if there is one */
	const inSquare = ( q: number, i: number, j: number ): Body | null => {

		const f = n.bodies[ q ], apart = f.apart!, x = ( i + 0.15 + 0.7 * hash( i, j, 690 + 20 * q, seed ) ) * apart, z = ( j + 0.15 + 0.7 * hash( i, j, 691 + 20 * q, seed ) ) * apart, size = f.where ? weigh( f.where, x, z, seed ) : 1;
		if ( hash( i, j, 692 + 20 * q, seed ) >= f.share! * size ) return null;
		const b = shape( f, q, i, j, x, z, size );
		return f.off && inTheWay( f.off, b ) ? null : b;

	};
	/** how far from its middle a body may reach, metres */
	const reach = ( f: Bodies, b: Body ): number => reachOf( f, b.wide, b.long );
	const single = n.bodies.map( ( f, q ) => f.at ? shape( f, q, 0, 0, f.at[ 0 ], f.at[ 1 ], 1 ) : null );
	/** the bodies that may reach into a stretch of the land, STRETCH metres a side: whoever asks, asks many places in one after another */
	const stretches = new Map<number, Near[]>();
	const inStretch = ( i: number, j: number ): Near[] => {

		const key = ( i + 32768 ) * 65536 + j + 32768, x = ( i + 0.5 ) * STRETCH, z = ( j + 0.5 ) * STRETCH;
		let all = stretches.get( key );
		if ( all ) return all;
		stretches.set( key, all = [] );
		for ( let q = 0; q < n.bodies.length; q ++ ) {

			const f = n.bodies[ q ], take = ( b: Body | null ): void => {

				if ( ! b ) return;
				const far = reach( f, b ) + 0.71 * STRETCH, dx = b.x - x, dz = b.z - z;
				if ( dx * dx + dz * dz < far * far ) all!.push( { q, body: b, family: f } );

			};
			if ( f.at ) { take( single[ q ] ); continue; }
			const r = reachOf( f, f.wide[ 1 ], f.long[ 1 ] ) + 0.5 * STRETCH, a = f.apart!;
			for ( let v = Math.floor( ( z - r ) / a ); v <= Math.floor( ( z + r ) / a ); v ++ ) for ( let u = Math.floor( ( x - r ) / a ); u <= Math.floor( ( x + r ) / a ); u ++ ) take( inSquare( q, u, v ) );

		}
		return all;

	};

	/** how high a body reaches at a place over its foot if it is whole, as a share of its height; below 0 beside it */
	const whole = ( b: Body, { rough, mouth, square = 0 }: Bodies, x: number, z: number ): number => {

		const dx = x - b.x, dz = z - b.z, far = 1.3 * b.wide * b.long * ( 1 + 0.4 * square ) * ( 1 + rough );
		if ( dx * dx + dz * dz > far * far ) return - 1;
		// (its outline is drawn out and in at the size of the body and at a third of that)
		const u = x + rough * b.wide * ( 1.5 * layered( x, z, 1.1 * b.wide, 4, seed + 611 ) ) - b.x, v = z + rough * b.wide * ( 1.5 * layered( x, z, 1.1 * b.wide, 4, seed + 612 ) ) - b.z;
		const along = ( u * b.ax + v * b.az ) / b.long, across = v * b.ax - u * b.az, r = mix( Math.sqrt( along * along + across * across ), Math.max( Math.abs( along ), Math.abs( across ) ), square ) / b.wide;
		if ( r >= 1 ) return - 1;
		const t = Math.max( 0, ( Math.max( r, mouth ?? 0 ) - b.blunt ) / ( 1 - b.blunt ) ), t2 = t * t, down = b.round < 0 ? mix( t * ( 2 - t ), t, 1 + b.round ) : b.round < 1 ? mix( t, t2, b.round ) : mix( t2, t2 * t2, b.round - 1 );
		return 1 - down - ( mouth && r < mouth ? 0.6 * mouth * b.wide / b.tall * ( 1 - ( r / mouth ) * ( r / mouth ) ) : 0 );

	};
	/** the blocks round a place: where the middle of each is, how high it stands and how far off, as a share of their width */
	const mids = new Float64Array( 9 * 4 );
	/** what the upright blocks of a body, so many metres wide, add at a place, as a share of its height. From one to the next the ground goes over a seventh of their width, and down into the cleft that parts them */
	const blocks = ( b: Body, f: Bodies, x: number, z: number, wide: number, k: number ): number => {

		const { differ, cleft } = f.parts!, u = ( x - b.x ) / wide, v = ( z - b.z ) / wide, own = seed + 17 * Math.round( b.x ) + 31 * Math.round( b.z ) + k, pu = u + 0.4 * noise( 1.3 * u, 1.3 * v, own ), pv = v + 0.4 * noise( 1.3 * u, 1.3 * v, own + 1 ), i = Math.floor( pu ), j = Math.floor( pv );
		let first = Infinity, second = Infinity;
		for ( let q = 0; q < 9; q ++ ) {

			const c = i + q % 3 - 1, d = j + Math.floor( q / 3 ) - 1, mu = c + 0.1 + 0.8 * hash( c, d, 680, own ), mv = d + 0.1 + 0.8 * hash( c, d, 681, own ), far = Math.sqrt( ( mu - pu ) * ( mu - pu ) + ( mv - pv ) * ( mv - pv ) ), o = 4 * q;
			mids[ o ] = mu; mids[ o + 1 ] = mv; mids[ o + 2 ] = hash( c, d, 682, own ); mids[ o + 3 ] = far;
			if ( far < first ) { second = first; first = far; } else if ( far < second ) second = far;

		}
		let sum = 0, all = 0;
		for ( let o = 0; o < 36; o += 4 ) {

			const w = 1 - ( mids[ o + 3 ] - first ) / 0.14;
			if ( w <= 0 ) continue;
			const key = ( k * 4096 + i + 2048 + o / 4 % 3 ) * 4096 + j + 2048 + Math.floor( o / 12 );
			let y = b.mids.get( key );
			if ( y === undefined ) b.mids.set( key, y = Math.max( 0, whole( b, f, b.x + mids[ o ] * wide, b.z + mids[ o + 1 ] * wide ) ) * ( 1 + differ * ( 2 * mids[ o + 2 ] - 1 ) ) );
			all += w * w;
			sum += w * w * y;

		}
		return sum / all * ( 1 - cleft * ( 1 - ramp( 0, 0.5, second - first ) ) );

	};
	/** how high a body reaches at a place over its foot, metres; below 0 beside it */
	const over = ( b: Body, f: Bodies, x: number, z: number ): number => {

		const own = whole( b, f, x, z ), p = f.parts;
		// (blocks of two sizes, the small ones on what the large ones reach)
		return b.tall * ( p ? ( 1 - p.hold ) * Math.max( 0, own ) + p.hold * ( 0.65 * blocks( b, f, x, z, p.wide * b.wide, 0 ) + 0.35 * blocks( b, f, x, z, 0.37 * p.wide * b.wide, 4 ) ) : own );

	};

	let atX = NaN, atZ = NaN, from = 0, to = Infinity, top = - Infinity, which = - 1, inI = NaN, inJ = NaN, near: Near[] = [];
	/** the highest body at a place, of those that are so wide */
	const find = ( x: number, z: number, least = 0, most = Infinity ): void => {

		if ( x === atX && z === atZ && least === from && most === to ) return;
		atX = x; atZ = z; from = least; to = most; top = - Infinity; which = - 1;
		const i = Math.floor( x / STRETCH ), j = Math.floor( z / STRETCH );
		if ( i !== inI || j !== inJ ) { near = inStretch( i, j ); inI = i; inJ = j; }
		for ( let k = 0; k < near.length; k ++ ) {

			const { q, body, family } = near[ k ];
			if ( body.wide < least || body.wide >= most ) continue;
			const y = over( body, family, x, z );
			if ( y > 0 && n.bodies[ q ].foot + y > top ) { top = n.bodies[ q ].foot + y; which = q; }

		}

	};

	let forX = NaN, forZ = NaN;
	const weights = new Float64Array( grounds.length );
	/** how much of each ground there is at a place */
	const share = ( x: number, z: number ): void => {

		if ( x === forX && z === forZ ) return;
		forX = x; forZ = z;
		weights.fill( 0 );
		weights[ 0 ] = 1;
		n.regions.forEach( ( r, k ) => {

			const w = weigh( r.where, x, z, seed );
			for ( let q = 0; q <= k; q ++ ) weights[ q ] *= 1 - w;
			weights[ k + 1 ] = w;

		} );

	};
	/**
	 * A level asks for the middles of its cells again and again while the ground there comes up and goes down, and neither what
	 * stands there nor whose land it is changes with that. So both are kept: for each width of cells, and in it for each block of them.
	 */
	const held = new Map<number, Map<number, Block>>();
	let blocksOf = new Map<number, Block>(), block: Block = null!, ofWidth = NaN, ofI = NaN, ofJ = NaN;
	/** which cell of `block` a place is the middle of, or - 1 */
	const cellOf = ( x: number, z: number, width: number ): number => {

		const i = Math.floor( x / width ), j = Math.floor( z / width );
		if ( ( i + 0.5 ) * width !== x || ( j + 0.5 ) * width !== z ) return - 1;
		const bi = Math.floor( i / BLOCK ), bj = Math.floor( j / BLOCK );
		if ( bi !== ofI || bj !== ofJ || width !== ofWidth ) {

			if ( width !== ofWidth ) { if ( ! held.has( width ) ) held.set( width, new Map() ); blocksOf = held.get( width )!; }
			const key = ( bi + 32768 ) * 65536 + bj + 32768;
			if ( ! blocksOf.has( key ) ) blocksOf.set( key, { known: new Uint8Array( BLOCK * BLOCK ), tops: new Float64Array( BLOCK * BLOCK ), kinds: new Int16Array( BLOCK * BLOCK ), shares: grounds.map( () => null ) } );
			block = blocksOf.get( key )!;
			ofWidth = width; ofI = bi; ofJ = bj;

		}
		return ( j - bj * BLOCK ) * BLOCK + i - bi * BLOCK;

	};
	const inBody = ( x: number, y: number, z: number, o = - 1 ): boolean => {

		if ( o >= 0 && block.known[ o ] & 1 ) { atX = x; atZ = z; from = 0; to = Infinity; top = block.tops[ o ]; which = block.kinds[ o ]; return y <= top; }
		find( x, z );
		if ( o >= 0 ) { block.known[ o ] |= 1; block.tops[ o ] = top; block.kinds[ o ] = which; }
		return y <= top;

	};
	const shareOf = ( x: number, z: number, o: number ): void => {

		if ( o < 0 ) return share( x, z );
		const { shares, known } = block;
		if ( known[ o ] & 2 ) { forX = x; forZ = z; for ( let q = 0; q < weights.length; q ++ ) weights[ q ] = shares[ q ] ? shares[ q ]![ o ] : 0; return; }
		share( x, z );
		known[ o ] |= 2;
		for ( let q = 0; q < weights.length; q ++ ) if ( weights[ q ] ) ( shares[ q ] ??= new Float64Array( BLOCK * BLOCK ) )[ o ] = weights[ q ];

	};
	const asked = ( what: 'wear' | 'stands' | 'rests' ) => ( x: number, y: number, z: number, width: number ): number => {

		const o = cellOf( x, z, width );
		if ( inBody( x, y, z, o ) ) return hard[ which ][ what ]( x, y, z, width );
		shareOf( x, z, o );
		let sum = 0;
		for ( let q = 0; q < grounds.length; q ++ ) if ( weights[ q ] > 0 ) sum += weights[ q ] * grounds[ q ][ what ]( x, y, z, width );
		return sum;

	};
	/** the one rock whose beds a place is in */
	const owner = ( x: number, y: number, z: number ): number => {

		if ( inBody( x, y, z ) ) return grounds.length + which;
		share( x, z );
		let most = 0;
		for ( let q = 1; q < grounds.length; q ++ ) if ( weights[ q ] > weights[ most ] ) most = q;
		return most;

	};
	return {
		within: ( land ) => ( { of: 'country', ...within( n, land ) } ),
		wear: asked( 'wear' ), stands: asked( 'stands' ), rests: asked( 'rests' ),
		clears: n.clears,
		cracks: null,
		firm( x, z, least, most ) { find( x, z, least, most ); return top; },
		bed( x, y, z ) { const q = owner( x, y, z ); return clamp( rocks[ q ].bed( x, y, z ), - BEDS_OF_ONE / 2, BEDS_OF_ONE / 2 - 1 ) + BEDS_OF_ONE * q; },
		floor: ( x, y, z ) => rocks[ owner( x, y, z ) ].floor( x, y, z ),
		hardness( bed ) { const q = Math.floor( bed / BEDS_OF_ONE + 0.5 ); return rocks[ q ].hardness( bed - BEDS_OF_ONE * q ); },
	};

}
