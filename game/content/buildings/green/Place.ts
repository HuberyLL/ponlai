// A place where plants live on what was built: its skeletons, each with the name of a list of materials, the plantings
// on them, and what no skeleton has a word for: bows of bamboo and ribs of a steel tree, roots and stems, still water.
import type { PlantPut, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { Aging, type SoilBed, type Corner, type Decay, type Skeleton, type SteadFace, type CreptStrand, moved, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { type Green, type Greenery, greenOn } from './Planting.ts';
import type { Climate } from './Plants.ts';

export interface GreenPart { by: string; house: Skeleton; decay?: Decay }
/** One planting: on which of the parts ( all, if not said ); the light is that of the whole place. */
export interface PartGreen extends Green { on?: readonly string[] }
/** Water: its outline, how high it stands, how deep it is; `falls`: it runs over this side of it down to so high. */
export interface Water { ring: readonly Corner[]; top: number; deep: number; falls?: { side: number; to: number } }
/** What a climber or moss is trained over: panels, nets, the skin of a steel tree. */
export interface Netted { face: SteadFace; of: string }
/** A skin over members, as a net of places: rows of them, each as long as the next. `of`: what lies there, shingles, glass, wattle; `but`: the cells it leaves open; `eyes`: round openings in it, or for glass where alone it is. */
export interface Spread { of: string; net: Vec[][]; thick?: number; but?: ( i: number, k: number ) => boolean; eyes?: readonly Eye[] }
/** A round opening: its middle and half its height and its breadth, counted in rows and in places of a row; `round`: the row comes back to its beginning. */
export interface Eye { row: number; place: number; high: number; wide: number }
/** How far within an eye a place of a net lies: 1 in its middle, 0 on its edge, less outside. */
export const inEye = ( e: Eye, i: number, k: number, places: number, closed: boolean ): number => { let d = k - e.place; if ( closed ) d -= places * Math.round( d / places ); return 1 - Math.hypot( ( i - e.row ) / e.high, d / e.wide ); };
/** A skin with round openings, and the panes that close them. */
export const eyed = ( of: string, thick: number, net: Vec[][], eyes: readonly Eye[], glass = false ): Spread => { const n = net[ 0 ].length - 1; return { of, thick, net, eyes, but: ( i, k ) => glass !== eyes.some( ( e ) => inEye( e, i + 0.5, k + 0.5, n, true ) > 0 ) }; };
export interface GreenPlace { parts: GreenPart[]; green?: PartGreen[]; strands?: CreptStrand[]; skins?: Spread[]; waters?: Water[]; nets?: Netted[]; /** what was planted there one by one, with its name */ set?: PlantPut[]; seed?: number; /** where in the world it stands ( Plants.ts ) */ climate?: Climate }

/** The lots a part of a place draws, so that its ruin and what grows on it know the same stones to have gone. */
export const agedBy = ( { seed = 1 }: Pick<GreenPlace, 'seed'>, k: number ): number => seed + 101 * k;
/** All that grows in a place, one planting after another. */
export function greeneryOf( { parts, green = [], set = [], seed = 1, climate }: GreenPlace ): Greenery {

	const out: Greenery = { plants: [ ...set ], beds: [], wires: [], strands: [], steads: [] };
	green.forEach( ( g, i ) => {

		const own = parts.filter( ( p ) => ! g.on || g.on.includes( p.by ) ), k = parts.findIndex( ( p ) => p === own[ 0 ] ), old = own.length === 1 && own[ 0 ].decay ? new Aging( own[ 0 ].house, own[ 0 ].decay, agedBy( { seed }, k ) ) : undefined;
		// ( what is not asked for plants still stands in the light of what is )
		const mine = together( ...own.map( ( p ) => p.house ) ), rest = parts.filter( ( p ) => ! own.includes( p ) ).map( ( p ) => p.house ), one = greenOn( mine, { climate, ...g, seed: ( g.seed ?? seed ) + 13 * i }, old, rest );
		for ( const key of [ 'plants', 'beds', 'wires', 'strands', 'steads' ] as const ) for ( const v of one[ key ] ) ( out[ key ] as unknown[] ).push( v );

	} );
	return out;

}

/** The same place elsewhere, turned about the upright and then moved ( Moved.ts ). */
export function placeMoved( { parts, green, strands, skins, waters, nets, set, seed, climate }: GreenPlace, by: Readonly<Vec>, turn = 0 ): GreenPlace {

	const c = Math.cos( turn ), d = Math.sin( turn ), way = ( [ x, y, z ]: Readonly<Vec> ): Vec => [ x * c + z * d, y, z * c - x * d ], to = ( v: Readonly<Vec> ): Vec => { const [ x, y, z ] = way( v ); return [ x + by[ 0 ], y + by[ 1 ], z + by[ 2 ] ]; }, corner = ( [ x, z ]: Corner ): Corner => [ x * c + z * d + by[ 0 ], z * c - x * d + by[ 2 ] ], face = ( f: SteadFace ): SteadFace => ( { ...f, at: to( f.at ), along: way( f.along ), up: way( f.up ), out: way( f.out ) } );
	return {
		seed, climate, parts: parts.map( ( p ) => ( { ...p, house: moved( p.house, by, turn ) } ) ), strands: strands?.map( ( s ) => ( { ...s, line: s.line.map( to ), out: s.out.map( way ) } ) ), skins: skins?.map( ( s ) => ( { ...s, net: s.net.map( ( r ) => r.map( to ) ) } ) ), waters: waters?.map( ( w ) => ( { ...w, ring: w.ring.map( corner ), top: w.top + by[ 1 ] } ) ), nets: nets?.map( ( n ) => ( { ...n, face: face( n.face ) } ) ), set: set?.map( ( p ) => ( { ...p, at: to( p.at ), x: way( p.x ), y: way( p.y ) } ) ),
		green: green?.map( ( g ) => ( { ...g, beds: g.beds?.map( ( b ) => ( { ...b, ring: b.ring.map( corner ), holes: b.holes?.map( ( h ) => h.map( corner ) ), foot: b.foot + by[ 1 ] } ) ), more: g.more?.map( face ), climbs: g.climbs?.map( to ), stranglers: g.stranglers?.map( ( s ) => ( { ...s, at: to( s.at ) } ) ), base: ( g.base ?? 0 ) + by[ 1 ] } ) ),
	};

}

// ---- curved members

const at = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
/** A member through some places, round and as thick as said at its two ends. */
export function strand( of: string, line: readonly Vec[], radius: number | readonly [ number, number ], out: Vec = [ 0, 1, 0 ] ): CreptStrand { const [ a, b ] = typeof radius === 'number' ? [ radius, radius ] : radius, n = line.length - 1; return { of, line: line.map( ( p ): Vec => [ ...p ] ), out: line.map( () => out ), radius: line.map( ( _, i ) => a + ( b - a ) * i / n ) }; }
/** The places along a curve told by a few of its own ( Catmull and Rom's ), so many between every two. */
export function curved( through: readonly Vec[], n = 8, closed = false ): Vec[] {

	const out: Vec[] = [], m = through.length, p = ( i: number ) => closed ? through[ ( i + m ) % m ] : through[ Math.max( 0, Math.min( m - 1, i ) ) ];
	for ( let i = 0; i < ( closed ? m : m - 1 ); i ++ ) for ( let k = 0; k < n; k ++ ) { const t = k / n, [ a, b, c, d ] = [ p( i - 1 ), p( i ), p( i + 1 ), p( i + 2 ) ]; out.push( [ 0, 1, 2 ].map( ( e ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ) ) as Vec ); }
	out.push( closed ? [ ...out[ 0 ] ] : [ ...through[ m - 1 ] ] );
	return out;

}
/** A bow from one foot to another, so high in its middle; `full`: how round it is, 2 a parabola, more a flatter back. */
export const bow = ( from: Vec, to: Vec, high: number, n = 20, full = 2 ): Vec[] => Array.from( { length: n + 1 }, ( _, k ) => { const t = k / n, p = at( from, to, t ); p[ 1 ] += high * ( 1 - Math.abs( 2 * t - 1 ) ** full ); return p; } );
/** A ring of so many places about an upright. */
export const hoop = ( [ x, y, z ]: Readonly<Vec>, r: number, n = 32, wave: ( a: number ) => number = () => 0 ): Vec[] => Array.from( { length: n + 1 }, ( _, k ) => { const a = 2 * Math.PI * k / n; return [ x + r * Math.cos( a ), y + wave( a ), z + r * Math.sin( a ) ]; } );
/** Oblong soil from above. */
export const bed = ( of: string, x0: number, x1: number, z0: number, z1: number, foot: number, high: number, more: Partial<SoilBed> = {} ): SoilBed => ( { of, ring: [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ], foot, high, soil: Math.max( 0.15, high - 0.05 ), rim: 0.06, ...more } );
/** One plant set by hand. */
export const plant = ( of: string, at: Vec, size = 1, turn = 0, seed = 1, lean: readonly [ number, number ] = [ 0, 0 ] ): PlantPut => ( { of, seed, at, x: [ Math.cos( turn ), 0, Math.sin( turn ) ], y: [ lean[ 0 ], 1, lean[ 1 ] ], size } );
