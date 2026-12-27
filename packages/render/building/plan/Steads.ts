// Where on a building something can grow.
//
// All of a building that lies out of doors is taken in pieces as broad as a stride, its walls, the heads of its
// walls, its floors, its roofs, the sides of its bodies, the ground at its foot. Such a piece is a stead: it knows
// which way it looks, how much of the sky and of the day's sun it sees, whether a drop lies beside it over which
// something can hang, or a wall in whose corner leaves gather and rain runs together; and how deep the soil on it
// is: deep in a bed that was made for plants, next to nothing on a roof that nobody has swept for years.
//
// No name of a building stands here and none of a plant. A skeleton of any kind has steads; so has a ruin, since
// what time has taken from it ( Decay.ts ) is asked for each of them. The light is worked out in a coarse grid of
// what stands there, so that a balcony lies in the shade of the next one and a court is dark at its foot.
import { fbm2, noise3 } from '../../util/noise.ts';
import { type Vec, along, cross, dot, squareTo, unit } from '../../vegetation/grown/Axis.ts';
import { type Area, type Oblong, boundsOf, within } from './Areas.ts';
import type { Aging } from './Decay.ts';
import { facesOfWalls } from './Faces.ts';
import { facesOfMass } from './Masses.ts';
import { type Corner, acrossOf, onSide, tipOf } from './Roof.ts';
import type { Skeleton } from './Skeleton.ts';

export const UPRIGHT: Vec = [ 0, 1, 0 ];
/** A number from 0 to 1 that hangs on nothing but a place and `k`. */
export function lotAt( [ x, y, z ]: Readonly<Vec>, k = 0 ): number {

	let h = Math.imul( Math.round( x * 50 ) + 7919 * k, 0x9E3779B1 ) ^ Math.imul( Math.round( y * 50 ) + 104729, 0x85EBCA6B ) ^ Math.imul( Math.round( z * 50 ) + 31 * k, 0xC2B2AE35 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x2C1B3C6D );
	h = Math.imul( h ^ ( h >>> 12 ), 0x297A2D39 );
	return ( ( h ^ ( h >>> 15 ) ) >>> 0 ) / 4294967296;

}

/** What a stead lies on: a wall, the head of one, a floor or a flat roof, a roof that slopes, the side or the top of a body, the ground, a bed, felt with pockets and water in it, wires stretched before a wall. */
export type SteadOn = 'wall' | 'head' | 'floor' | 'roof' | 'body' | 'ground' | 'bed' | 'felt' | 'wires';
export interface Stead {
	at: Vec;
	/** out of what it lies on */
	out: Vec;
	/** up the slope; along it where that is level */
	up: Vec;
	on: SteadOn;
	/** what the skeleton calls that */
	of?: string;
	/** how broad it is, metres */
	size: number;
	/** how deep its soil is, metres */
	soil: number;
	/** how much of the sky it sees, and how much of the day the sun is on it, each 0 to 1 */
	sky: number;
	sun: number;
	/** how wet it stays, 0 to 1 */
	wet: number;
	/** the level way out over a drop beside it */
	edge?: Vec;
	/** the level way to what rises beside it */
	nook?: Vec;
	/** it was made for something to grow there */
	meant: boolean;
	/** it lies in an opening: only what is left to itself grows over it */
	gap: boolean;
	/** how high there is room over it, metres, at most 12 */
	room: number;
	/** which bed it lies in */
	bed?: number;
	near: number[];
}
/** A flat face to be taken in steads besides those of the skeleton: what a net, a deck of poles, the skin of something not in the skeleton is. */
export interface SteadFace { at: Vec; along: Vec; up: Vec; out: Vec; area: Area; on?: SteadOn; of?: string; soil?: number; wet?: number; meant?: boolean; step?: number }
/** Soil within a rim: its outline from above, how high its foot lies, how high the rim stands over that, how deep the soil is. `over`: the sides it may hang over, all if not said. */
export interface SoilBed { of: string; ring: readonly Corner[]; holes?: ReadonlyArray<readonly Corner[]>; foot: number; high: number; soil: number; /** how thick its rim is; none in the ground */ rim: number; over?: readonly number[]; /** what is to grow in it, if not whatever suits ( the characters' `kinds` ) */ kinds?: string; /** how much has to grow before its turn comes, 0 to 1 */ need?: number; /** a hedge as high as this over the rim fills it while it is tended */ hedge?: number; /** a curtain hangs from the rim on the sides `over` names, one plant every so many metres */ fringe?: number }

// ---- the light

/** What stands somewhere, in a coarse grid: whether one sees the sky from a place. */
export class Shade {

	readonly cell: number;
	private readonly low: Vec;
	private readonly n: readonly [ number, number, number ];
	private readonly full: Uint8Array;
	private readonly base: number;

	constructor( low: Vec, high: Vec, base: number, most = 6e6 ) {

		const size = [ 0, 1, 2 ].map( ( k ) => high[ k ] - low[ k ] + 4 ), cell = Math.max( 0.4, Math.cbrt( size[ 0 ] * size[ 1 ] * size[ 2 ] / most ) );
		this.cell = cell;
		this.low = [ low[ 0 ] - 2, low[ 1 ] - 2, low[ 2 ] - 2 ];
		this.n = [ Math.ceil( size[ 0 ] / cell ), Math.ceil( size[ 1 ] / cell ), Math.ceil( size[ 2 ] / cell ) ];
		this.full = new Uint8Array( this.n[ 0 ] * this.n[ 1 ] * this.n[ 2 ] );
		this.base = base;

	}

	private at( x: number, y: number, z: number ): number {

		const i = Math.floor( ( x - this.low[ 0 ] ) / this.cell ), j = Math.floor( ( y - this.low[ 1 ] ) / this.cell ), k = Math.floor( ( z - this.low[ 2 ] ) / this.cell ), [ a, b, c ] = this.n;
		return i < 0 || j < 0 || k < 0 || i >= a || j >= b || k >= c ? - 1 : i + a * ( j + b * k );

	}
	mark( [ x, y, z ]: Readonly<Vec> ): void { const c = this.at( x, y, z ); if ( c >= 0 ) this.full[ c ] = 1; }
	is( [ x, y, z ]: Readonly<Vec> ): boolean { if ( y < this.base ) return true; const c = this.at( x, y, z ); return c >= 0 && this.full[ c ] > 0; }
	/** Everything over a ring of corners between two heights. */
	fill( ring: readonly Corner[], holes: ReadonlyArray<readonly Corner[]>, from: number, to: number, stands?: ( x: number, z: number ) => number ): void {

		const [ x0, x1, z0, z1 ] = boundsOf( { corners: ring } ), c = this.cell, at = ( v: number, k: number ) => Math.floor( ( v - this.low[ k ] ) / c ), area = { corners: ring, holes }, [ a, b ] = this.n;
		for ( let k = at( z0, 2 ); k <= at( z1, 2 ); k ++ ) for ( let i = at( x0, 0 ); i <= at( x1, 0 ); i ++ ) {

			const x = this.low[ 0 ] + ( i + 0.5 ) * c, z = this.low[ 2 ] + ( k + 0.5 ) * c;
			if ( i < 0 || k < 0 || i >= a || k >= this.n[ 2 ] || within( area, x, z ) < - 0.34 * c ) continue;
			const top = stands ? Math.min( to, stands( x, z ) ) : to;
			for ( let j = Math.max( 0, at( from, 1 ) ); j <= Math.min( b - 1, at( top - 0.02, 1 ) ); j ++ ) this.full[ i + a * ( j + b * k ) ] = 1;

		}

	}
	/** Whether a way is free. */
	free( from: Readonly<Vec>, way: Readonly<Vec>, far = 60 ): boolean {

		const step = 0.7 * this.cell;
		for ( let s = 0; s < far; s += s < 6 ? step : 1.6 * step ) { const p = along( from, way, s ), c = this.at( ...p ); if ( c < 0 ) return p[ 1 ] > this.base; if ( this.full[ c ] ) return false; }
		return true;

	}
	/** How far up it is free, at most so far. */
	room( from: Readonly<Vec>, most = 12 ): number { for ( let s = 0; s < most; s += this.cell ) { const c = this.at( from[ 0 ], from[ 1 ] + s, from[ 2 ] ); if ( c < 0 ) return most; if ( this.full[ c ] ) return s; } return most; }

}
/** The ways one looks up, and how much each of them counts. */
const HEAVEN: ReadonlyArray<readonly [ Vec, number ]> = [ [ [ 0, 1, 0 ], 1 ], ...[ 0, 1, 2, 3, 4 ].map( ( k ): [ Vec, number ] => [ [ 0.5 * Math.cos( 1.2566 * k + 0.3 ), 0.866, 0.5 * Math.sin( 1.2566 * k + 0.3 ) ], 0.87 ] ), ...[ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( k ): [ Vec, number ] => [ [ 0.9 * Math.cos( 0.7854 * k ), 0.436, 0.9 * Math.sin( 0.7854 * k ) ], 0.44 ] ) ];
const ALL = HEAVEN.reduce( ( a, [ , w ] ) => a + w, 0 );

/** The bodies of a skeleton in a grid. */
export function shadeOf( house: Skeleton, base: number, aging?: Aging, more: readonly SoilBed[] = [], beside: readonly Skeleton[] = [] ): Shade {

	const low: Vec = [ 1e9, base, 1e9 ], high: Vec = [ - 1e9, base + 1, - 1e9 ], grow = ( [ x, y, z ]: Readonly<Vec> ) => { low[ 0 ] = Math.min( low[ 0 ], x ); high[ 0 ] = Math.max( high[ 0 ], x ); low[ 2 ] = Math.min( low[ 2 ], z ); high[ 2 ] = Math.max( high[ 2 ], z ); low[ 1 ] = Math.min( low[ 1 ], y ); high[ 1 ] = Math.max( high[ 1 ], y ); };
	for ( const b of more ) for ( const [ x, z ] of b.ring ) grow( [ x, b.foot + b.high, z ] );
	for ( const one of [ house, ...beside ] ) {

		for ( const w of one.walls ) { const top = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ); grow( w.from ); grow( along( w.to, UPRIGHT, top ) ); if ( w.about ) { const r = Math.hypot( w.from[ 0 ] - w.about.at[ 0 ], w.from[ 2 ] - w.about.at[ 1 ] ); grow( [ w.about.at[ 0 ] - r, w.from[ 1 ], w.about.at[ 1 ] - r ] ); grow( [ w.about.at[ 0 ] + r, w.from[ 1 ], w.about.at[ 1 ] + r ] ); } }
		for ( const f of one.floors ) for ( const [ x, z ] of f.corners ) grow( [ x, f.top, z ] );
		for ( const g of one.grounds ) for ( const [ x, z ] of g.corners ) { grow( [ x, g.foot, z ] ); grow( [ x, g.foot + g.high, z ] ); }
		for ( const p of one.posts ) { grow( p.foot ); grow( p.head ); }
		for ( const r of one.roofs ) for ( const s of r.sides ) for ( const d of [ tipOf( s ), s.top ] ) for ( const a of [ - s.half, s.half ] ) grow( onSide( s, a, d ) );

	}
	if ( low[ 0 ] > high[ 0 ] ) { grow( [ - 1, base, - 1 ] ); grow( [ 1, base, 1 ] ); }
	const shade = new Shade( low, high, base ), stands = aging?.decay.fallen ? ( x: number, z: number ) => aging.standing( x, z ) : undefined, gone = ( x: number, z: number, from: number ) => aging?.decay.fallen ? aging.lost( x, z ) > from : false;
	marked( shade, house, stands, gone );
	for ( const one of beside ) marked( shade, one, undefined, () => false );
	for ( const b of more ) if ( b.high > 0.3 ) shade.fill( b.ring, b.holes ?? [], b.foot, b.foot + b.high );
	return shade;

}
/** What light goes through. */
const clear = ( { of }: { of?: string } ): boolean => !! of && /\bglass\b/.test( of );
/** Fills the grid with what one skeleton has. */
function marked( shade: Shade, house: Skeleton, stands: ( ( x: number, z: number ) => number ) | undefined, gone: ( x: number, z: number, from: number ) => boolean ): void {

	for ( const f of facesOfWalls( house.walls.filter( ( w ) => w.as !== 'frieze' ) ) ) if ( f.as === 'front' ) {

		// ( a little into the wall from its face, and open where it is open )
		const step = 0.8 * shade.cell, n = Math.ceil( f.long / step ), m = Math.ceil( f.high / step );
		for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < m; k ++ ) { const a = ( i + 0.5 ) * f.long / n, b = ( k + 0.5 ) * f.high / m; if ( within( f.area, a, b ) < - 0.1 ) continue; const p = along( along( along( f.at, f.along, a ), f.up, b ), f.out, - 0.08 ); if ( ! stands || p[ 1 ] < stands( p[ 0 ], p[ 2 ] ) ) shade.mark( p ); }

	}
	for ( const f of house.floors ) if ( ! clear( f ) && ! gone( ...middle( f.corners ), 0.6 ) ) shade.fill( f.corners, f.holes, f.top - f.thick, f.top );
	for ( const g of house.grounds ) if ( ! g.in ) shade.fill( g.corners, [], g.foot, g.foot + g.high, stands );
		else for ( let y = 0, n = Math.max( 1, Math.ceil( g.high / shade.cell ) ); y < n; y ++ ) { const by = ( typeof g.in === 'number' ? g.in : Math.max( ...g.in ) ) * ( y + 0.5 ) / n; shade.fill( inward( g.corners, by ), [], g.foot + g.high * y / n, g.foot + g.high * ( y + 1 ) / n, stands ); }
	for ( const p of house.posts ) if ( p.radius > 0.12 ) for ( let s = 0, l = Math.hypot( ...along( p.head, p.foot, - 1 ) ); s < l; s += 0.8 * shade.cell ) shade.mark( along( p.foot, along( p.head, p.foot, - 1 ), s / l ) );
	for ( const r of house.roofs ) if ( ! clear( r ) ) for ( const s of r.sides ) for ( let d = tipOf( s ); d < s.top; d += 0.7 * shade.cell ) for ( const [ from, to ] of acrossOf( s, d ) ) for ( let a = from; a < to; a += 0.7 * shade.cell ) { const p = onSide( s, a, d, - 0.05 ); if ( ! gone( p[ 0 ], p[ 2 ], 0.42 ) ) shade.mark( p ); }

}
const middle = ( ring: readonly Corner[] ): [ number, number ] => [ ring.reduce( ( a, c ) => a + c[ 0 ], 0 ) / ring.length, ring.reduce( ( a, c ) => a + c[ 1 ], 0 ) / ring.length ];
/** A ring drawn in toward its middle by about so much. */
const inward = ( ring: readonly Corner[], by: number ): Corner[] => { const [ x, z ] = middle( ring ); return ring.map( ( [ a, b ] ): Corner => { const l = Math.hypot( a - x, b - z ) || 1, k = Math.max( 0, 1 - 1.3 * by / l ); return [ x + ( a - x ) * k, z + ( b - z ) * k ]; } ); };

// ---- the steads

export interface SteadPlan {
	/** how broad one is, metres */
	step?: number;
	aging?: Aging;
	/** how high the ground lies, and how far round the building it is asked, metres; how deep its soil is */
	base?: number;
	around?: number;
	earth?: number;
	beds?: readonly SoilBed[];
	more?: readonly SteadFace[];
	/** the way to the sun at noon */
	noon?: Vec;
	/** what stands there besides, and only takes the light */
	beside?: readonly Skeleton[];
	/** what of the building is asked at all */
	only?: ( at: Readonly<Vec>, out: Readonly<Vec>, of: string | undefined ) => boolean;
	/** only the beds and what is given besides */
	bare?: boolean;
	/** how long nobody has swept, 0 to 1: as much lies on what is level */
	unswept?: number;
	/** floors, roofs and bodies that are of earth themselves, by a word in their name: how deep it is */
	earthy?: Readonly<Record<string, number>>;
}
export interface Steads { all: Stead[]; shade: Shade; noon: Vec }

/** How a stead lies from its faces' ways: up the slope if there is one. */
const uphill = ( out: Readonly<Vec>, way: Readonly<Vec> ): Vec => Math.abs( out[ 1 ] ) > 0.985 ? squareTo( way, out ) : squareTo( UPRIGHT, out );

export function steadsOf( house: Skeleton, { step = 0.35, aging, base = 0, around = 1.4, earth = 0.5, beds = [], more = [], noon = [ 0.35, 0.72, 0.6 ], beside = [], only, bare = false, unswept = 0, earthy = {} }: SteadPlan = {} ): Steads {

	const shade = shadeOf( house, base, aging, beds, beside ), all: Stead[] = [], south = unit( noon ), fallen = ( aging?.decay.fallen ?? 0 ) > 0;
	const add = ( at: Vec, out: Vec, way: Vec, on: SteadOn, size: number, more: Partial<Stead> = {}, own = false ): void => {

		if ( ! own && only && ! only( at, out, more.of ) ) return;
		const p = aging && ! own ? aging.moved( at ) : at, words = more.of?.split( ' ' ), earthen = ! own && words && Object.keys( earthy ).find( ( k ) => words.includes( k ) );
		if ( earthen ) more = { soil: earthy[ earthen ], meant: true, wet: 0.45, ...more };
		all.push( { at: p, out, up: uphill( out, way ), on, size, soil: 0, sky: - 1, sun: 0, wet: 0, meant: false, gap: false, room: 12, near: [], ...more } );

	};
	/** A face in pieces, none of them in line with the next. */
	const face = ( f: { at: Vec; along: Vec; up: Vec; out: Vec; area: Area }, on: SteadOn, each: number, more: Partial<Stead> = {}, here?: ( p: Vec ) => boolean, own = false ): void => {

		const [ a0, a1, b0, b1 ] = boundsOf( f.area ), n = Math.max( 1, Math.round( ( a1 - a0 ) / each ) ), m = Math.max( 1, Math.round( ( b1 - b0 ) / each ) ), [ u, v ] = [ ( a1 - a0 ) / n, ( b1 - b0 ) / m ], outer = { corners: f.area.corners, holes: [] };
		for ( let k = 0; k < m; k ++ ) for ( let i = 0; i < n; i ++ ) {

			const mid = along( along( f.at, f.along, a0 + ( i + 0.5 ) * u ), f.up, b0 + ( k + 0.5 ) * v ), a = a0 + ( i + 0.5 + ( n > 1 ? 0.56 * ( lotAt( mid, 1 ) - 0.5 ) : 0 ) ) * u, b = b0 + ( k + 0.5 + ( m > 1 ? 0.56 * ( lotAt( mid, 2 ) - 0.5 ) : 0 ) ) * v, p = along( along( f.at, f.along, a ), f.up, b );
			if ( within( outer, a, b ) < 0 || here && ! here( p ) ) continue;
			const gap = f.area.holes.length > 0 && within( f.area, a, b ) < - 0.02;
			if ( gap && on !== 'wall' ) continue;
			add( p, f.out, f.up, on, Math.sqrt( u * v ), { ...more, gap }, own );

		}

	};
	if ( ! bare ) {

		const kept = ( p: Vec ) => ! fallen || p[ 1 ] < aging!.standing( p[ 0 ], p[ 2 ] ) - 0.05;
		for ( const f of facesOfWalls( house.walls.filter( ( w ) => w.as !== 'frieze' && w.as !== 'pediment' ) ) ) {

			if ( f.as === 'jamb' || f.as === 'head' || f.as === 'sill' ) continue;
			face( f, f.as === 'top' ? 'head' : 'wall', step, {}, kept );
			// ( where it has broken off its head is as uneven as the stones )
			if ( fallen && f.as === 'front' ) for ( let s = step / 2; s < f.long; s += step ) {

				const p = along( along( f.at, f.along, s ), f.out, - 0.2 ), top = aging!.standing( p[ 0 ], p[ 2 ] ), whole = aging!.topAt( p[ 0 ], p[ 2 ] ) ?? 0;
				if ( top < whole - 0.1 && top > f.at[ 1 ] + 0.1 && top < f.at[ 1 ] + f.high ) add( [ p[ 0 ], top, p[ 2 ] ], UPRIGHT, f.along, 'head', step );

			}

		}
		const rings = house.grounds.map( ( g ) => ( { ring: g.corners, foot: g.foot, top: g.foot + g.high } ) );
		for ( const g of house.grounds ) for ( const f of facesOfMass( g, rings.filter( ( r ) => Math.abs( r.foot - g.foot - g.high ) < 0.05 ).map( ( r ) => r.ring ) ) ) if ( f.as === 'side' || f.as === 'top' ) face( f, 'body', step, { of: g.of }, kept );
		for ( const f of house.floors ) {

			const [ x0, , , z1 ] = boundsOf( f ), here = ( p: Vec ) => ! fallen || aging!.lost( p[ 0 ], p[ 2 ] ) < 0.55, ring = ( r: readonly Corner[] ) => r.map( ( [ x, z ] ) => [ x - x0, z1 - z ] as const );
			face( { at: [ x0, f.top, z1 ], along: [ 1, 0, 0 ], up: [ 0, 0, - 1 ], out: UPRIGHT, area: { corners: ring( f.corners ), holes: f.holes.map( ring ) } }, f.as === 'roof' ? 'roof' : 'floor', step, { of: f.of ?? f.as }, here );

		}
		for ( const r of house.roofs ) for ( const s of r.sides ) for ( let d = tipOf( s ) + 0.3 * step; d < s.top; d += step ) for ( const [ from, to ] of acrossOf( s, d ) ) for ( let a = from + 0.3 * step; a < to; a += step ) {

			const u = a + 0.5 * step * ( lotAt( [ a, d, s.at[ 1 ] ] ) - 0.5 ), p = onSide( s, u, d, r.thick ), q = onSide( s, u, Math.min( s.top, d + 0.1 ), r.thick ), w = onSide( s, u + 0.05, d, r.thick );
			if ( fallen && aging!.lost( p[ 0 ], p[ 2 ] ) > 0.42 ) continue;
			const up = unit( along( q, p, - 1 ) ), out = unit( cross( unit( along( w, p, - 1 ) ), up ) );
			add( p, out[ 1 ] < 0 ? [ - out[ 0 ], - out[ 1 ], - out[ 2 ] ] : out, up, 'roof', step, { of: r.of ?? 'roof' } );

		}

	}
	// ---- the ground round its foot
	if ( ! bare && around > 0 ) {

		const xs = [ ...house.walls.flatMap( ( w ) => [ w.from, w.to ] ), ...house.posts.map( ( p ) => p.foot ), ...house.grounds.flatMap( ( g ) => g.corners.map( ( [ x, z ] ): Vec => [ x, g.foot, z ] ) ) ].filter( ( p ) => p[ 1 ] < base + 1 );
		if ( xs.length ) {

			const [ x0, x1, z0, z1 ] = [ Math.min( ...xs.map( ( p ) => p[ 0 ] ) ), Math.max( ...xs.map( ( p ) => p[ 0 ] ) ), Math.min( ...xs.map( ( p ) => p[ 2 ] ) ), Math.max( ...xs.map( ( p ) => p[ 2 ] ) ) ], paved = house.floors.filter( ( f ) => Math.abs( f.top - base ) < 0.35 ), each = Math.max( step, 0.4 );
			for ( let x = x0 - around; x < x1 + around; x += each ) for ( let z = z0 - around; z < z1 + around; z += each ) {

				const p: Vec = [ x + 0.5 * each * lotAt( [ x, base, z ], 3 ), base, z + 0.5 * each * lotAt( [ x, base, z ], 4 ) ];
				if ( shade.is( [ p[ 0 ], base + 0.25, p[ 2 ] ] ) || paved.some( ( f ) => within( f, p[ 0 ], p[ 2 ] ) > 0 ) ) continue;
				// ( only where it is near something that stands )
				if ( ! NEAR.some( ( [ a, b ] ) => shade.is( [ p[ 0 ] + a * around, base + 0.5, p[ 2 ] + b * around ] ) || shade.is( [ p[ 0 ] + 0.5 * a * around, base + 0.5, p[ 2 ] + 0.5 * b * around ] ) ) ) continue;
				add( p, UPRIGHT, [ 1, 0, 0 ], 'ground', each, { soil: earth } );

			}

		}

	}
	// ---- what was made for plants, and what is given besides
	beds.forEach( ( b, k ) => {

		const [ x0, x1, z0, z1 ] = boundsOf( { corners: b.ring } ), inner = { corners: b.ring.map( ( [ x, z ] ) => [ x - x0, z1 - z ] as const ), holes: ( b.holes ?? [] ).map( ( h ) => h.map( ( [ x, z ] ) => [ x - x0, z1 - z ] as const ) ) }, narrow = Math.min( x1 - x0, z1 - z0 ), each = Math.max( 0.16, Math.min( step, narrow / 2 ) );
		face( { at: [ x0, b.foot + b.high - ( b.rim ? 0.05 : 0 ), z1 ], along: [ 1, 0, 0 ], up: [ 0, 0, - 1 ], out: UPRIGHT, area: inner }, 'bed', each, { of: b.of, soil: b.soil, meant: true, bed: k, wet: 0.5 }, ( p ) => within( { corners: b.ring, holes: b.holes ?? [] }, p[ 0 ], p[ 2 ] ) > b.rim, true );

	} );
	for ( const f of more ) face( f, f.on ?? 'wall', f.step ?? step, { of: f.of, soil: f.soil ?? 0, wet: f.wet ?? 0, meant: f.meant ?? false }, undefined, true );

	// ---- which lie beside one another
	const c = 1.75 * Math.max( step, 0.4 ), grid = new Map<number, number[]>(), key = ( i: number, j: number, k: number ) => Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ Math.imul( k, 83492791 ), cellOf = ( p: Readonly<Vec> ) => [ Math.floor( p[ 0 ] / c ), Math.floor( p[ 1 ] / c ), Math.floor( p[ 2 ] / c ) ] as const;
	all.forEach( ( s, i ) => { const k = key( ...cellOf( s.at ) ), has = grid.get( k ); if ( has ) has.push( i ); else grid.set( k, [ i ] ); } );
	all.forEach( ( s, i ) => {

		const [ x, y, z ] = cellOf( s.at ), seen = new Set<number>();
		for ( let a = - 1; a < 2; a ++ ) for ( let b = - 1; b < 2; b ++ ) for ( let e = - 1; e < 2; e ++ ) for ( const j of grid.get( key( x + a, y + b, z + e ) ) ?? [] ) {

			if ( j === i || seen.has( j ) ) continue;
			seen.add( j );
			const q = all[ j ], d = Math.hypot( q.at[ 0 ] - s.at[ 0 ], q.at[ 1 ] - s.at[ 1 ], q.at[ 2 ] - s.at[ 2 ] );
			// ( from an eave to the wall under it is a longer way than from one to the next on either )
			if ( d < 1.1 * ( s.size + q.size ) + ( s.on !== q.on ? 0.25 : 0 ) && dot( s.out, q.out ) > - 0.3 ) s.near.push( j );

		}

	} );
	// ---- and how each of them lies
	const from = 1.25 * shade.cell;
	for ( const s of all ) {

		const p = along( s.at, s.out, from ), level = s.out[ 1 ] > 0.7;
		if ( level ) for ( const [ a, b ] of NEAR ) {

			const [ x, y, z ] = s.at, up = shade.is( [ x + a * 0.8 * shade.cell, y + 0.45, z + b * 0.8 * shade.cell ] ) && shade.is( [ x + a * 0.8 * shade.cell, y + 0.45 + shade.cell, z + b * 0.8 * shade.cell ] );
			if ( up ) s.nook = s.nook ? unit( along( s.nook, [ a, 0, b ], 1 ) ) : unit( [ a, 0, b ] );
			else if ( s.on !== 'ground' && ! shade.is( [ x + a * 1.3 * shade.cell, y - 0.7, z + b * 1.3 * shade.cell ] ) && ! shade.is( [ x + a * 1.3 * shade.cell, y - 0.7 - shade.cell, z + b * 1.3 * shade.cell ] ) && ! shade.is( [ x + a * 0.9 * shade.cell, y + 0.3, z + b * 0.9 * shade.cell ] ) ) s.edge = s.edge ? unit( along( s.edge, [ a, 0, b ], 1 ) ) : unit( [ a, 0, b ] );

		}
		let sky = 0;
		for ( const [ way, w ] of HEAVEN ) if ( dot( way, s.out ) > 0.02 && shade.free( p, way ) ) sky += w;
		s.sky = sky / ALL;
		if ( s.sky > 0.03 ) for ( const h of [ - 1.05, - 0.5, 0, 0.5, 1.05 ] ) { const c = Math.cos( h ), d = Math.sin( h ), way = unit( [ south[ 0 ] * c + south[ 2 ] * d, south[ 1 ] * ( 0.45 + 0.55 * c ), south[ 2 ] * c - south[ 0 ] * d ] ); if ( dot( way, s.out ) > 0.05 && shade.free( p, way ) ) s.sun += 0.2; }
		if ( level ) s.room = shade.room( along( s.at, UPRIGHT, 1.2 * shade.cell ) );
		// ( rain runs into corners and stands on what is level; what never sees the sun dries slowly )
		s.wet = Math.min( 1, Math.max( s.wet, s.on === 'ground' ? 0.5 : 0, ( level ? 0.3 : 0.12 ) * Math.min( 1, 2 * s.sky ) + ( s.nook ? 0.25 : 0 ) + 0.3 * ( 1 - s.sun ) + ( s.at[ 1 ] < base + 1.2 ? 0.15 : 0 ) ) );
		if ( ! s.meant && s.on !== 'ground' && s.on !== 'felt' ) {

			// ( leaves and dust: most in corners, on what is level some, on a slope a trace in the joints )
			const lies = fbm2( s.at[ 0 ] * 0.7 + 3.1 * s.at[ 1 ], s.at[ 2 ] * 0.7, 3 ) + 0.5;
			s.soil = Math.max( s.soil, unswept * ( level ? ( s.nook ? 0.16 : 0.05 ) * ( 0.5 + lies ) + ( s.on === 'head' || s.on === 'body' ? 0.05 : 0 ) : 0.02 + 0.03 * Math.max( 0, s.out[ 1 ] ) + 0.02 * noise3( s.at[ 0 ], s.at[ 1 ], s.at[ 2 ] ) ) );

		}

	}
	return { all, shade, noon: south };

}
const NEAR = [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( k ): readonly [ number, number ] => [ Math.cos( Math.PI * k / 4 ), Math.sin( Math.PI * k / 4 ) ] );
/** An oblong as a face to be taken in steads. */
export const oblongFace = ( at: Vec, way: Vec, up: Vec, [ a0, a1, b0, b1 ]: Oblong, more: Omit<SteadFace, 'at' | 'along' | 'up' | 'out' | 'area'> = {} ): SteadFace => ( { at, along: way, up, out: unit( cross( way, up ) ), area: { corners: [ [ a0, b0 ], [ a1, b0 ], [ a1, b1 ], [ a0, b1 ] ], holes: [] }, ...more } );
