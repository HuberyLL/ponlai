// The skeleton of a house put up by hand: two rows of posts, a plate on each, poles across, and a roof over all of
// it that comes far down. On the ground or on piles, over land or over water, long or short, its roof straight or
// bent like a boat turned over, open at the ends, walled or without walls: all of that is numbers.
//
// A house is planned with its ridge along x and its front at + x, and turned to look at whoever comes when it is
// done. Nothing says how two sticks are joined. Where one crosses another they are laid so that they touch, and
// what touches is tied ( Ties.ts ).
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Hole, type Post, type Roof, type Side, type Skeleton, type Wall, bones, moved, roofsMeeting, skeletonsTogether as together } from '../../../../packages/render/building.ts';

export const DEG = Math.PI / 180;
/** Something round that stands or leans: a post, a pile, a prop. */
export const upright = ( foot: Vec, head: Vec, radius: number, of = 'post' ): Post => ( { of, foot, head, radius, corner: false } );
/** Something round that lies: `bow`, how far its middle is bent up, or toward `off`. */
export const lying = ( a: Vec, b: Vec, radius: number, of = 'pole', more: Partial<Bar> = {} ): Bar => ( { as: 'beam', of, from: a, to: b, high: 2 * radius, wide: 2 * radius, round: true, ...more } );
/** A thing set down: what it is, where, how high it is there, which way its front looks, radians from x toward - z. */
export const put = ( of: string, [ x, y, z ]: Vec, high: number, turn = 0, lean: readonly [ number, number ] = [ 0, 0 ] ): Post => ( { of, foot: [ x, y, z ], head: [ x + lean[ 0 ] * high, y + high, z + lean[ 1 ] * high ], radius: 0.1, corner: false, way: [ Math.cos( turn ), 0, - Math.sin( turn ) ] } );
/** So many places from one to another, its ends among them, no further apart than said. */
export const every = ( a: number, b: number, apart: number ): number[] => { const n = Math.max( 1, Math.ceil( ( b - a ) / apart - 0.05 ) ); return Array.from( { length: n + 1 }, ( _, k ) => a + ( b - a ) * k / n ); };
/** The same things in several places, each turned as said. */
export const placed = ( all: ReadonlyArray<readonly [ Skeleton, number, number, number?, number? ]> ): Skeleton => together( ...all.map( ( [ s, x, z, turn = 0, y = 0 ] ) => moved( s, [ x, y, z ], turn * DEG ) ) );
export const outline = ( long: number, wide: number, [ x, z ]: Corner = [ 0, 0 ] ): Corner[] => [ [ x - long / 2, z + wide / 2 ], [ x + long / 2, z + wide / 2 ], [ x + long / 2, z - wide / 2 ], [ x - long / 2, z - wide / 2 ] ];
/** A straight wall from one place to another, its head level or as told by how far along it one is. */
export function wallOf( of: string, [ x0, z0 ]: Corner, [ x1, z1 ]: Corner, foot: number, head: number | ( ( s: number ) => number ), thick: number, holes: readonly Hole[] = [], as: Wall[ 'as' ] = 'wall' ): Wall {

	const l = Math.hypot( x1 - x0, z1 - z0 ), n = typeof head === 'number' ? 1 : Math.max( 6, Math.round( l / 0.25 ) );
	return { as, of, from: [ x0, foot, z0 ], to: [ x1, foot, z1 ], thick, head: Array.from( { length: n + 1 }, ( _, k ) => [ l * k / n, Math.max( 0, ( typeof head === 'number' ? head : head( l * k / n ) ) - foot ) ] as const ), out: [ - ( z1 - z0 ) / l, 0, ( x1 - x0 ) / l ], holes };

}
export const door = ( at: number, wide: number, high: number, foot = 0 ): Hole => ( { at, wide, foot, head: foot + high } );

const STILL = { out: 0, up: 0, reach: 0 } as const, LEVEL = { corner: 0, over: 1 } as const;
/** How a roof's end is: it goes on `over` past the last post, leaning out by `leans` for every metre up; or it is round, or slopes down as the sides do. */
export type RoofEnd = { over: number; leans?: number } | 'round' | 'hip';
const overOf = ( e: RoofEnd ) => typeof e === 'string' ? 0 : e.over;
export interface LongRoof { /** the middle of its ridge, seen from above; how long the straight part is; half its breadth, to the tip of the eave */ at?: Corner; long: number; half: number; /** how high it is so far in from its eave */ rise: ReadonlyArray<readonly [ number, number ]>; front: RoofEnd; back: RoofEnd; /** how much higher its ridge and eaves are at the ends, and over how far */ lifted?: { corner: number; over: number }; /** how far the eave of an end that slopes lies past the straight part */ out?: number; of?: string }
/** A roof with its ridge along x. */
export function longRoof( { at: [ x, z ] = [ 0, 0 ], long, half, rise, front, back, lifted, out = 0, of }: LongRoof ): Roof {

	const end = ( e: RoofEnd ): Side[ 'ends' ][ number ] => e === 'round' ? { over: 0 } : e === 'hip' ? { hip: 1 } : e.leans ? { hip: - e.leans } : { over: e.over }, more = ( e: RoofEnd ) => e === 'hip' ? out : e !== 'round' && e.leans ? e.over : 0, l = long + more( front ) + more( back ), mid = x + ( more( front ) - more( back ) ) / 2;
	const plain = { rise, top: half, sweep: STILL, lifted: lifted ? { ...lifted, past: true, bend: 2 } : LEVEL, single: true }, flat = ( e: 1 | - 1 ): Side => ( { ...plain, at: [ mid, 0, z + e * half ], along: [ e, 0, 0 ], half: l / 2, ends: e > 0 ? [ end( back ), end( front ) ] : [ end( front ), end( back ) ] } );
	const round = ( e: 1 | - 1 ): Side => ( { ...plain, lifted: LEVEL, top: half - 0.02, at: [ mid + e * ( l / 2 + half ), 0, z ], along: [ 0, 0, - e ], half: Math.PI * half / 2, round: half, ends: [ { over: 0 }, { over: 0 } ] } );
	const hipped = ( e: 1 | - 1 ): Side => ( { ...plain, lifted: LEVEL, at: [ mid + e * l / 2, 0, z ], along: [ 0, 0, - e ], half, ends: [ { hip: 1 }, { hip: 1 } ] } );
	// ( the two straight sides come first and half way on, where a ridge is laid once )
	const [ a, b ] = [ front, back ].map( ( e, k ) => e === 'round' ? round( k ? - 1 : 1 ) : e === 'hip' ? hipped( k ? - 1 : 1 ) : null );
	return { of, sides: a && b ? [ flat( 1 ), a, flat( - 1 ), b ] : [ flat( 1 ), flat( - 1 ), ...[ a, b ].filter( ( q ) => q !== null ) ], closing: 'gables', purlins: [], rafter: 0.1, thick: 0.4 };

}
/** A round roof about an upright, like a hat. */
export const hat = ( [ x, z ]: Corner, half: number, rise: LongRoof[ 'rise' ], of?: string ): Roof => ( { of, sides: [ { at: [ x, 0, z + half ], along: [ 1, 0, 0 ], half: Math.PI * half, rise, top: half - 0.02, ends: [ { over: 0 }, { over: 0 } ], sweep: STILL, lifted: LEVEL, single: true, round: half } ], closing: 'cone', purlins: [], rafter: 0.1, thick: 0.4 } );

export interface Hand {
	/** between the rows of outer posts: along the ridge, and across it */
	long: number;
	wide: number;
	/** how high the floor is over the ground, 0 if one lives on it; how far down the piles go where there is water */
	floor?: number;
	deep?: number;
	/** over the floor: the plates on the posts, the ridge */
	wall: number;
	ridge: number;
	/** 0: the roof runs straight up; 1: it is bent like a hull */
	bow?: number;
	eave: number;
	front?: RoofEnd;
	back?: RoofEnd;
	lifted?: LongRoof[ 'lifted' ];
	/** how much of its length lies open under the roof, before the front wall and behind the back one */
	porch?: readonly [ front: number, back: number ];
	/** from one pair of posts to the next, and how thick they are */
	bay?: number;
	post?: number;
	/** posts under the ridge at every so manyth pair, none if 0; rows of others so far from the middle, each under a pole of its own */
	middle?: number;
	rows?: readonly number[];
	/** posts and the poles on them, unless its walls carry the roof */
	frame?: boolean;
	/** where one goes in: at the end or in the long side, which then is its front */
	entry?: 'end' | 'side';
	/** in the front: how far from the middle, how wide, how high over the floor, how high */
	windows?: ReadonlyArray<readonly [ at: number, wide: number, foot: number, high: number ]>;
	/** what its walls are of, none if null */
	sides?: string | null;
	ends?: string | null;
	thick?: number;
	doors?: { /** so far from the middle, to the right as one comes in */ at: number; wide: number; high: number; /** what hangs in it, how far it stands open */ shut?: string; ajar?: number; back?: boolean };
	/** the floor goes on so far before the house, under the open sky, so wide */
	terrace?: readonly [ long: number, wide: number ];
	/** how one gets up: a trunk with steps in it, a ladder of two poles */
	climb?: 'trunk' | 'ladder' | null;
	rail?: boolean;
	of?: string;
	/** poles that cross over the ridge at its ends */
	horns?: number;
	/** what stands on its floor: names of things and where, along the house and across it, shares of its half */
	holds?: ReadonlyArray<readonly [ of: string, x: number, z: number, high: number, turn?: number ]>;
}

/** How high a hand-built roof's rafters lie, so far in from the tip of its eave. */
export function riseOf( { wide, wall, ridge, eave, bow = 0, floor = 0 }: Hand ): Array<readonly [ number, number ]> {

	const half = wide / 2, f = ( t: number ) => ( 1 - bow ) * t + bow * Math.sin( t * Math.PI / 2 ) ** 0.96, first = f( 0.04 ) / 0.04, n = bow ? 10 : 1, low = floor + wall, high = ridge - wall;
	return [ [ 0, low - eave / half * high * first * ( bow ? 0.92 : 1 ) ], ...eave > 0.01 && bow ? [ [ 0.5 * eave, low - 0.5 * eave / half * high * first * 0.97 ] as const ] : [], ...Array.from( { length: n + 1 }, ( _, k ) => [ eave + half * k / n, low + high * f( k / n ) ] as const ).filter( ( [ d ] ) => d > 0.01 ) ];

}
/** Reads a rise as straight pieces. */
export const highAt = ( rise: LongRoof[ 'rise' ], d: number ): number => { let i = 1; while ( i < rise.length - 1 && rise[ i ][ 0 ] < d ) i ++; const [ a, b ] = [ rise[ i - 1 ], rise[ i ] ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( d - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ); };

/** Two poles and the rungs tied across them, from the ground up to an edge. */
export function ladder( foot: Vec, head: Vec, wide = 0.5, r = 0.035 ): Skeleton {

	const d: Vec = [ head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ], l = Math.hypot( ...d ), flat = Math.hypot( d[ 0 ], d[ 2 ] ) || 1, side: Vec = flat > 0.05 ? [ - d[ 2 ] / flat, 0, d[ 0 ] / flat ] : [ 0, 0, 1 ], out: Vec = [ - d[ 0 ] / flat * d[ 1 ] / l, flat / l, - d[ 2 ] / flat * d[ 1 ] / l ], at = ( t: number, e: number, o = 0 ): Vec => [ 0, 1, 2 ].map( ( k ) => foot[ k ] + d[ k ] * t + side[ k ] * e * wide / 2 + out[ k ] * o ) as Vec, n = Math.max( 2, Math.round( l / 0.32 ) );
	return bones( { bars: [ ...[ - 1, 1 ].map( ( e ) => lying( at( 0, e ), at( 1 + 0.55 / l, e ), r ) ), ...Array.from( { length: n }, ( _, k ) => lying( at( ( k + 0.7 ) / n, - 1.3, r + 0.02 ), at( ( k + 0.7 ) / n, 1.3, r + 0.02 ), 0.02, 'rung' ) ) ] } );

}

/** A floor of poles on beams on piles: the piles, two beams to each pair, poles on these along it, and the floor's own across them. */
export function decked( [ x0, x1 ]: readonly [ number, number ], wide: number, top: number, { apart = 1.6, deep = 0, r = 0.09, rows = [ - 1, 1 ], piles = true, of = 'deck', way = 'across' }: { apart?: number; deep?: number; r?: number; /** where its piles stand across it, shares of its half */ rows?: readonly number[]; piles?: boolean; of?: string; way?: 'across' | 'along' } = {} ): Skeleton {

	const skin = 0.07, joist = 0.05, beam = 0.07, w = wide / 2, y1 = top - skin - joist, y0 = y1 - joist - beam, xs = every( x0 + 0.15, x1 - 0.15, apart );
	return bones( {
		posts: piles ? xs.flatMap( ( x, k ) => rows.map( ( t ) => upright( [ x + ( k % 2 ? 0.03 : - 0.02 ), - deep - 0.3, t * ( w - 0.12 ) ], [ x, y0 - beam - 0.005, t * ( w - 0.14 ) ], r, 'pile' ) ) ) : [],
		bars: [ ...xs.map( ( x ) => lying( [ x, y0, - w - 0.14 ], [ x, y0, w + 0.14 ], beam ) ), ...way === 'across' ? every( - w + 0.12, w - 0.12, 0.62 ).map( ( z ) => lying( [ x0 - 0.05, y1, z ], [ x1 + 0.05, y1, z ], joist ) ) : [] ],
		floors: [ { as: 'floor', of, corners: outline( x1 - x0, wide, [ ( x0 + x1 ) / 2, 0 ] ), holes: [], top: way === 'across' ? top : top - 2 * joist, thick: skin, way: way === 'across' ? [ 0, 0, 1 ] : [ 1, 0, 0 ] } ],
	} );

}

/** What stands in an opening of a wall: what shuts it, by its name, so far open; poles over it where nothing else would carry the wall; bars. */
export function inHole( w: Wall, h: Hole, shut?: string, ajar = 0, carried = false, barred = false ): Skeleton {

	const l = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), d: Vec = [ ( w.to[ 0 ] - w.from[ 0 ] ) / l, 0, ( w.to[ 2 ] - w.from[ 2 ] ) / l ], at = ( s: number, y: number, o = 0 ): Vec => [ 0, 1, 2 ].map( ( k ) => w.from[ k ] + d[ k ] * s + w.out[ k ] * o + ( k === 1 ? y : 0 ) ) as Vec, [ a, b ] = [ h.at - h.wide / 2, h.at + h.wide / 2 ], all = bones(), r = 0.055;
	if ( carried ) { const n = Math.max( 1, Math.round( w.thick / ( 2.1 * r ) ) ); for ( let k = 0; k < n; k ++ ) { const o = ( ( k + 0.5 ) / n - 0.5 ) * ( w.thick + 0.02 ); all.bars.push( lying( at( a - 0.22, h.head - r, o ), at( b + 0.22, h.head - r, o ), r, 'lintel' ) ); } }
	if ( barred ) { const n = Math.max( 1, Math.round( h.wide / 0.16 ) - 1 ); for ( let k = 1; k <= n; k ++ ) { const s = a + k * h.wide / ( n + 1 ); all.posts.push( upright( at( s, h.foot - 0.03 ), at( s, h.head - ( carried ? r : - 0.03 ) ), 0.02, 'window bar' ) ); } }
	if ( shut ) { const o = w.thick / 2 + 0.035, c = Math.cos( ajar ), s = Math.sin( ajar ), p = at( a - 0.05, 0, o ), q: Vec = [ 0, 1, 2 ].map( ( k ) => p[ k ] + ( d[ k ] * c + w.out[ k ] * s ) * ( h.wide + 0.1 ) ) as Vec; all.walls.push( wallOf( shut, [ p[ 0 ], p[ 2 ] ], [ q[ 0 ], q[ 2 ] ], w.from[ 1 ] + 0.02, w.from[ 1 ] + h.head - ( carried ? 2 * r : - 0.04 ), 0.03, [], 'free' ) ); }
	return all;

}

/** A house from its numbers, its front toward + z. */
export function handHouse( hand: Hand ): Skeleton {

	const { long, wide, floor = 0, deep = 0, wall, ridge, eave, front = { over: 0.5 }, back = { over: 0.4 }, lifted, porch: [ before, behind ] = [ 0, 0 ], bay = 2, post: R = 0.08, middle = 2, rows = [], sides = 'wall', ends = 'gable', thick = 0.12, doors, terrace, climb = 'trunk', rail, of, horns, holds = [], frame = true, entry = 'end', windows = [] } = hand;
	const X = long / 2, Z = wide / 2, rise = riseOf( hand ), half = Z + eave, r = 0.8 * R, low = floor - 0.02, plate = floor + wall, top = floor + ridge, xs = every( - X + ( back === 'round' ? 0 : R ), X - ( front === 'round' ? 0 : R ), bay ), at = ( z: number ) => highAt( rise, half - Math.abs( z ) ), ground = floor ? - deep - 0.35 : - 0.4, lift = ( x: number ) => lifted ? lifted.corner * Math.max( 0, 1 - ( X - Math.abs( x ) ) / lifted.over ) ** 2 : 0;
	const posts: Post[] = [], bars: Bar[] = [], walls: Wall[] = [], pile = floor > 0.25 ? 'pile' : 'post';
	if ( frame ) for ( const [ k, x ] of xs.entries() ) {

		for ( const e of [ - 1, 1 ] ) posts.push( upright( [ x, ground, e * ( Z + 0.02 * ( k % 2 ) ) ], [ x, plate - 2 * r + lift( x ), e * Z ], R, pile ) );
		// ( a pole across, against the inner side of its two posts, and another half way up to the ridge )
		bars.push( lying( [ x + R + 0.8 * r, plate - 2.9 * r + lift( x ), - Z - 0.3 ], [ x + R + 0.8 * r, plate - 2.9 * r + lift( x ), Z + 0.3 ], 0.8 * r, 'tie' ) );
		if ( middle && ( k === 0 || k === xs.length - 1 || k % middle === 0 ) ) { const off = doors && ( k === xs.length - 1 || k === 0 ) && Math.abs( doors.at ) < doors.wide / 2 + R ? doors.at + ( doors.at > 0 ? - 1 : 1 ) * ( doors.wide / 2 + R + 0.05 ) : 0; posts.push( upright( [ x, floor > 0.25 ? low : - 0.4, off ], [ x, top - 2 * r + lift( x ), 0 ], 1.1 * R ) ); }
		for ( const q of rows ) for ( const e of [ - 1, 1 ] ) posts.push( upright( [ x, floor > 0.25 ? low : - 0.4, e * q ], [ x, at( q ) - 2 * r + lift( x ), e * q ], R ) );
		if ( rows.length ) { const q = rows[ 0 ]; bars.push( lying( [ x - R - 0.7 * r, at( q ) - 3 * r, - q - 0.35 ], [ x - R - 0.7 * r, at( q ) - 3 * r, q + 0.35 ], 0.7 * r, 'tie' ) ); }

	}
	const over = ( e: RoofEnd ) => typeof e === 'string' ? 0.1 : 0.7 * e.over, /** where a pole under the slopes ends: an end that slopes too has it short of its own */ stops = ( z: number ) => [ back, front ].map( ( e ) => e === 'hip' ? Math.max( 0.12, X + eave - ( half - Math.abs( z ) ) - 0.06 ) : X + over( e ) ), line = ( z: number, y: number, q: number, name = 'plate' ) => lifted ? [ - 1, 1 ].map( ( e ) => lying( [ 0, y, z ], [ e * ( X + over( e > 0 ? front : back ) ), y + lifted.corner, z ], q, name, { bow: - 0.35 * lifted.corner, off: [ 0, 1, 0 ] } ) ) : [ lying( [ - stops( z )[ 0 ], y, z ], [ stops( z )[ 1 ], y, z ], q, name ) ];
	if ( frame ) bars.push( ...[ - Z, Z ].flatMap( ( z ) => line( z, plate - r, r ) ) );
	bars.push( ...line( 0, top - r, r, 'ridge pole' ), ...[ ...rows, ...rows.length ? [] : [ Z / 2 ] ].flatMap( ( q ) => [ - q, q ] ).flatMap( ( z ) => line( z, at( z ) - 0.8 * r, 0.8 * r, 'purlin' ) ) );
	// ( where nothing stands under it, the pole half way up lies on one across )
	if ( frame && ! rows.length && middle ) for ( const [ k, x ] of xs.entries() ) if ( k === 0 || k === xs.length - 1 || k % middle === 0 ) bars.push( lying( [ x + 1.1 * R + 0.6 * r, at( Z / 2 ) - 2.2 * r + lift( x ), - Z / 2 - 0.3 ], [ x + 1.1 * R + 0.6 * r, at( Z / 2 ) - 2.2 * r + lift( x ), Z / 2 + 0.3 ], 0.6 * r, 'tie' ) );
	const [ a, b ] = [ - X + behind, X - before ], under = 0.03, foot = floor > 0.25 ? floor : 0, side = entry === 'side', more: Skeleton[] = [], fitted = ( w: Wall, h: Hole, door: boolean ) => { const all = inHole( w, h, door ? doors!.shut : undefined, door ? doors!.ajar : undefined, ! frame, ! door ); posts.push( ...all.posts ); bars.push( ...all.bars ); more.push( bones( { walls: all.walls } ) ); };
	if ( sides ) for ( const e of [ 1, - 1 ] ) {

		const holes = side ? [ ...doors && ( e > 0 || doors.back ) ? [ door( ( b - a ) / 2 + e * doors.at, doors.wide, doors.high ) ] : [], ...e > 0 ? windows.map( ( [ s, w, f, h ] ) => door( ( b - a ) / 2 + s, w, h, f ) ) : [] ] : [], w = wallOf( sides, e > 0 ? [ a, Z ] : [ b, - Z ], e > 0 ? [ b, Z ] : [ a, - Z ], foot, plate - under, thick, holes, 'free' );
		walls.push( w );
		holes.forEach( ( h ) => fitted( w, h, h.foot === 0 ) );

	}
	// ( round an end the posts stand in half a ring, and the plate runs from one to the next )
	for ( const [ e, q ] of [ [ 1, front ], [ - 1, back ] ] as const ) if ( q === 'round' ) {

		const n = Math.max( 2, Math.round( Math.PI * Z / Math.min( bay, 1.35 ) ) ), on = ( k: number ): Corner => { const u = Math.PI * k / n; return [ e * ( X + Z * Math.sin( u ) ), e * Z * Math.cos( u ) ]; };
		for ( let k = 1; k < n; k ++ ) posts.push( upright( [ on( k )[ 0 ], ground, on( k )[ 1 ] ], [ on( k )[ 0 ], plate - 2 * r, on( k )[ 1 ] ], R, pile ) );
		for ( let k = 1; k <= n; k ++ ) {

			const [ p, s ] = [ on( k - 1 ), on( k ) ], u = Math.PI * ( k - 0.5 ) / n, o: Vec = [ e * Math.sin( u ), 0, e * Math.cos( u ) ], t = 0.12 * ( k % 2 ? 1 : - 1 ) * r, past = 0.12;
			bars.push( lying( [ p[ 0 ] - past * ( s[ 0 ] - p[ 0 ] ), plate - r + t, p[ 1 ] - past * ( s[ 1 ] - p[ 1 ] ) ], [ s[ 0 ] + past * ( s[ 0 ] - p[ 0 ] ), plate - r + t, s[ 1 ] + past * ( s[ 1 ] - p[ 1 ] ) ], r, 'plate', { bow: Z * ( 1 - Math.cos( Math.PI / 2 / n ) ) * 1.3, off: o } ) );
			if ( ends ) walls.push( wallOf( ends, p, s, foot, plate - under, thick, [], 'free' ) );

		}

	}
	if ( ends ) for ( const [ e, q ] of [ [ 1, front ], [ - 1, back ] ] as const ) if ( q !== 'round' ) {

		// ( seen from outside its left end is at + z in front and at - z behind )
		const x = e > 0 ? b : a, hole = doors && ! side && ( e > 0 || doors.back ) ? [ door( Z + doors.at, doors.wide, doors.high, 0 ) ] : [], w = wallOf( ends, [ x, e * Z ], [ x, - e * Z ], foot, q === 'hip' ? plate - under : ( s ) => at( s - Z ) - under + lift( x ), thick, hole, q === 'hip' ? 'free' : 'gable' );
		walls.push( w );
		hole.forEach( ( h ) => fitted( w, h, true ) );

	}
	const deck = floor > 0.25 ? decked( [ - X - 0.1, X + 0.1 ], wide + 0.1, floor, { piles: false, deep } ) : bones(), out = terrace && floor > 0.25 ? moved( decked( [ 0, terrace[ 0 ] ], terrace[ 1 ], floor - 0.03, { deep, apart: 1.5, rows: terrace[ 1 ] > 3 ? [ - 1, 0, 1 ] : [ - 1, 1 ] } ), [ X + 0.12, 0, 0 ] ) : null, edge = X + 0.12 + ( terrace?.[ 0 ] ?? 0 );
	const up = floor > 0.35 && climb ? climb === 'trunk' ? bones( { posts: [ { of: 'step trunk', foot: [ edge + 0.55 * ( floor + 0.3 ) + 0.1, - 0.05, 0.2 * wide ], head: [ edge + 0.02, floor + 0.1, 0.2 * wide ], radius: 0.1, corner: false, way: [ 0.8, 0.5, 0 ] } ] } ) : ladder( [ edge + 0.45 * floor + 0.08, - deep, 0.2 * wide ], [ edge + 0.07, floor, 0.2 * wide ], 0.55 ) : null;
	const railed = rail && terrace ? railing( [ [ X + 0.2, floor, - terrace[ 1 ] / 2 + 0.08 ], [ edge - 0.08, floor, - terrace[ 1 ] / 2 + 0.08 ], [ edge - 0.08, floor, 0.2 * wide - 0.45 ] ] ) : null, crossed = horns ? [ - 1, 1 ].flatMap( ( e ) => [ - 1, 1 ].map( ( f ) => { const q = e > 0 ? front : back, x = e * ( X + ( overOf( q ) ) - 0.1 ) + f * 0.05, d = 0.26 * half; return lying( [ x, highAt( rise, half - d ) + 0.42 + lift( X * e ), - f * d ], [ x, top + 0.42 + lift( X * e ) + horns * ( top - highAt( rise, half - d ) ) / d, f * horns ], 0.045, 'horn' ); } ) ) : [];
	const whole = together( bones( { posts: [ ...posts, ...holds.map( ( [ name, x, z, high, turn = 0 ] ) => put( name, [ x * X, foot, z * Z ], high, turn * DEG ) ) ], bars: [ ...bars, ...crossed ], walls, roofs: [ longRoof( { long, half, rise, front, back, lifted, out: eave, of } ) ] } ), deck, ...more, ...[ out, up, railed ].filter( ( q ) => q !== null ) );
	return side ? whole : moved( whole, [ 0, 0, 0 ], - Math.PI / 2 );

}

/** Posts at the edge of a floor with a pole along their heads and another half way. */
export function railing( line: readonly Vec[], high = 0.85, apart = 1.5, r = 0.035 ): Skeleton {

	const posts: Post[] = [], bars: Bar[] = [];
	line.slice( 1 ).forEach( ( b, i ) => {

		const a = line[ i ], d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( d[ 0 ], d[ 2 ] ), n: Vec = [ - d[ 2 ] / l, 0, d[ 0 ] / l ], at = ( t: number, y: number, o = 0 ): Vec => [ a[ 0 ] + d[ 0 ] * t + n[ 0 ] * o, a[ 1 ] + d[ 1 ] * t + y, a[ 2 ] + d[ 2 ] * t + n[ 2 ] * o ];
		for ( const t of every( 0, 1, apart / l ) ) if ( i === 0 || t > 0.01 ) posts.push( upright( at( t, - 0.35 ), at( t, high + 0.12 ), r, 'rail post' ) );
		for ( const y of [ 0.48 * high, high ] ) bars.push( lying( at( - 0.14 / l, y, 1.8 * r ), at( 1 + 0.14 / l, y, 1.8 * r ), 0.8 * r, 'rail' ) );

	} );
	return bones( { posts, bars } );

}

/** A walk on piles along a line, with a handrail on one side, on both or on none. */
export function walk( line: readonly Vec[], { wide = 1.3, deep = 1.5, rails = 1, apart = 1.7 }: { wide?: number; deep?: number; rails?: 0 | 1 | 2; apart?: number } = {} ): Skeleton {

	return together( ...line.slice( 1 ).map( ( b, i ) => {

		const a = line[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), turn = - Math.atan2( b[ 2 ] - a[ 2 ], b[ 0 ] - a[ 0 ] ), h = ( a[ 1 ] + b[ 1 ] ) / 2;
		const sides = [ - 1, 1 ].slice( 0, rails ).map( ( e ) => railing( [ [ 0.1, h, e * ( wide / 2 - 0.02 ) ], [ l - 0.1, h, e * ( wide / 2 - 0.02 ) ] ], 0.9, apart ) );
		return moved( together( decked( [ - 0.1, l + 0.1 ], wide, h, { deep, apart, r: 0.075 } ), ...sides ), [ a[ 0 ], 0, a[ 2 ] ], turn );

	} ) );

}

/** Things set along a line, or round a ring if it closes, no further apart than said; each a little unlike the last. */
export function setAlong( of: string, line: readonly Vec[], apart: number, high: number, { turn = 0, lean = 0, closed = false }: { /** which way its front looks from the way along, degrees */ turn?: number; /** how far its head leans to the right of that way, for each metre up */ lean?: number; closed?: boolean } = {} ): Skeleton {

	const posts: Post[] = [], on = closed ? [ ...line, line[ 0 ] ] : line, lens = on.slice( 1 ).map( ( b, i ) => Math.hypot( b[ 0 ] - on[ i ][ 0 ], b[ 2 ] - on[ i ][ 2 ] ) ), all = lens.reduce( ( a, b ) => a + b, 0 ), n = Math.max( 1, Math.round( all / apart ) ), odd = ( k: number, m: number ) => { const v = Math.sin( 12.9898 * k + 78.233 * m ) * 43758.5453; return v - Math.floor( v ) - 0.5; };
	for ( let k = 0; k < n + ( closed ? 0 : 1 ); k ++ ) {

		let s = Math.min( all - 1e-6, k * all / n ), i = 0;
		while ( i < lens.length - 1 && s > lens[ i ] ) s -= lens[ i ++ ];
		const [ a, b ] = [ on[ i ], on[ i + 1 ] ], t = s / lens[ i ], d = [ ( b[ 0 ] - a[ 0 ] ) / lens[ i ], ( b[ 2 ] - a[ 2 ] ) / lens[ i ] ], w = Math.atan2( - d[ 1 ], d[ 0 ] ) + ( turn + 24 * odd( k, 1 ) ) * DEG;
		posts.push( put( of, [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t + 0.1 * apart * odd( k, 2 ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t + 0.1 * apart * odd( k, 3 ) ], high * ( 1 + 0.3 * odd( k, 4 ) ), w, [ - d[ 1 ] * lean + 0.06 * odd( k, 5 ), d[ 0 ] * lean + 0.06 * odd( k, 6 ) ] ) );

	}
	return bones( { posts } );

}
/** An oval round a place, as many places as it needs. */
export const oval = ( rx: number, rz: number, [ x, z ]: Corner = [ 0, 0 ], y = 0, n = 48 ): Vec[] => Array.from( { length: n }, ( _, k ): Vec => { const a = 2 * Math.PI * k / n; return [ x + rx * Math.cos( a ), y, z - rz * Math.sin( a ) ]; } );

/** A roof of its own before a door: how deep, how wide, how high its ridge and its eave. */
export type Porch = readonly [ deep: number, wide: number, ridge: number, eave: number ];
export interface RoundHand { radius: number; wall: number; ridge: number; bow?: number; eave: number; floor?: number; thick?: number; post?: number; posts?: number; of?: string; door?: { wide: number; high: number; shut?: string; ajar?: number } | null; /** four posts round the middle that hold a ring of poles, so far from it */ inner?: number; porch?: Porch; roof?: string; holds?: Hand[ 'holds' ] }
/** A round house, its door toward + z: posts in a ring, a wall round them, a roof like a hat. */
export function roundHouse( { radius: Z, wall, ridge, bow = 0, eave, floor = 0, thick = 0.12, post: R = 0.06, posts: n = 14, of = 'wall', door: way = { wide: 0.8, high: 1.5 }, inner, porch, roof, holds = [] }: RoundHand ): Skeleton {

	const rise = riseOf( { long: 0, wide: 2 * Z, wall, ridge, eave, bow, floor } ), half = Z + eave, r = 0.8 * R, plate = floor + wall, posts: Post[] = [], bars: Bar[] = [], walls: Wall[] = [], more: Skeleton[] = [], low = floor > 0.25 ? floor : 0, step = 2 * Math.PI / n, first = Math.PI / 2 - step / 2, on = ( k: number, q = Z ): Corner => [ q * Math.cos( first + k * step ), q * Math.sin( first + k * step ) ];
	for ( let k = 0; k < n; k ++ ) {

		// ( from the door on, against the clock as one looks down on it )
		const [ a, b ] = [ on( k + 1 ), on( k ) ], u = first + ( k + 0.5 ) * step, o: Vec = [ Math.cos( u ), 0, Math.sin( u ) ], hole = way && k === 0 ? [ door( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 2, way.wide, way.high ) ] : [], w = wallOf( of, a, b, low, plate - 0.03, thick, hole, 'free' );
		posts.push( upright( [ b[ 0 ], floor > 0.25 ? - 0.35 : - 0.4, b[ 1 ] ], [ b[ 0 ], plate - 2 * r, b[ 1 ] ], R, floor > 0.25 ? 'pile' : 'post' ) );
		bars.push( lying( [ a[ 0 ], plate - r + ( k % 2 ? 0.1 * r : 0 ), a[ 1 ] ], [ b[ 0 ], plate - r + ( k % 2 ? 0 : 0.1 * r ), b[ 1 ] ], r, 'plate', { bow: 1.3 * Z * ( 1 - Math.cos( step / 2 ) ), off: o } ) );
		walls.push( w );
		if ( hole.length ) more.push( inHole( w, hole[ 0 ], way!.shut, way!.ajar ) );

	}
	if ( inner ) {

		const y = highAt( rise, half - inner ), p = [ 45, 135, 225, 315 ].map( ( a ): Corner => [ inner * Math.cos( a * DEG ), inner * Math.sin( a * DEG ) ] );
		posts.push( ...p.map( ( [ x, z ] ) => upright( [ x, floor > 0.25 ? floor : - 0.4, z ], [ x, y - 2.6 * r, z ], 1.1 * R ) ) );
		p.forEach( ( a, k ) => { const b = p[ ( k + 1 ) % 4 ], h = y - ( k % 2 ? 1.6 : 3 ) * r, e = 0.2; bars.push( lying( [ a[ 0 ] - e * ( b[ 0 ] - a[ 0 ] ), h, a[ 1 ] - e * ( b[ 1 ] - a[ 1 ] ) ], [ b[ 0 ] + e * ( b[ 0 ] - a[ 0 ] ), h, b[ 1 ] + e * ( b[ 1 ] - a[ 1 ] ) ], 0.8 * r, 'tie' ) ); } );

	}
	return porched( together( bones( { posts: [ ...posts, ...holds.map( ( [ name, x, z, high, turn = 0 ] ) => put( name, [ x * Z, low, z * Z ], high, turn * DEG ) ) ], bars, walls, roofs: [ hat( [ 0, 0 ], half, rise, roof ) ] } ), ...more ), porch, Z, roof );

}
/** A house with a small roof before its door, on four poles, its ridge running out from the wall; the two are cut where they meet. */
export function porched( house: Skeleton, porch: Porch | undefined, z: number, of?: string, r = 0.035 ): Skeleton {

	if ( ! porch ) return house;
	const [ deep, wide, ridge, eave ] = porch, w = wide / 2, rise = [ [ 0, eave ], [ w + 0.2, ridge ] ] as const, back = 0.6 * ridge, l = deep + back, x = z + deep - l / 2, y = highAt( rise, 0.2 );
	const posts = y > 0.5 ? [ - 1, 1 ].flatMap( ( e ) => [ 0.1, deep - 0.05 ].map( ( d ) => upright( [ z + d, - 0.3, e * w ], [ z + d, y - 2 * r, e * w ], r ) ) ) : [ upright( [ z + deep - 0.1, - 0.3, 0.36 * w ], [ z + deep - 0.1, ridge - 2 * r, 0 ], r ) ], bars = [ ...y > 0.5 ? [ - w, w ].map( ( q ) => lying( [ z - 0.3, y - r, q ], [ z + deep + 0.15, y - r, q ], r, 'plate' ) ) : [], lying( [ z - 0.7 * back, ridge - r, 0 ], [ z + deep + 0.25, ridge - r, 0 ], r, 'ridge pole' ) ];
	const all = together( house, moved( bones( { posts, bars, roofs: [ longRoof( { at: [ x, 0 ], long: l, half: w + 0.2, rise, front: { over: 0 }, back: { over: 0 }, of } ) ] } ), [ 0, 0, 0 ], - Math.PI / 2 ) ), met = roofsMeeting( all.roofs.map( ( q ) => q.sides ) );
	return { ...all, roofs: all.roofs.map( ( q, k ) => ( { ...q, sides: met[ k ] } ) ) };

}
