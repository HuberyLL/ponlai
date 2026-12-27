// What the buildings of the desert and of the lands of Islam have in common, as skeletons: the portal with its
// deep niche, the dome on its drum, the slender tower, the arcade with a frame round every arch.
//
// They grow from the square and the eighth of a turn. A dome stands on a drum, the drum on eight sides, these on
// a square; a portal is a slab that stands higher than what is behind it, with one arch as wide as two thirds of
// it, a niche behind that and a honeycomb that closes the niche; a tower has stages, each narrower than the
// last, and a balcony on a honeycomb where one ends.
//
// Nothing here says what any of it is made of; the names are what the lists ( Lists.ts ) know it by.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Comb, type Corner, type Opens, type Panel, type Post, type Skeleton, type Vault, type Wall, archArea, bones, box, carried, framing, moved, oblongArea, ringOf, spandrels, skeletonsTogether as together } from '../../../../packages/render/building.ts';

export type Arched = NonNullable<Opens[ 'arch' ]>;
export const OUT: Vec = [ 0, 0, 1 ], ALONG: Vec = [ 1, 0, 0 ];
/** An opening with an arch over it; `high`: up to where that springs. */
export const arched = ( as: string, at: number | readonly number[], wide: number, foot: number, high: number, rise = 0.62 * wide, arch: Arched = 'tudor', more: Partial<Opens> = {} ): Opens => ( { as, at, wide, foot, high, arch, rise, ring: 0.24, ...more } );
export const opens = ( as: string, at: number | readonly number[], wide: number, foot: number, high: number, more: Partial<Opens> = {} ): Opens => ( { as, at, wide, foot, high, ...more } );
/** Places along a side, `n` bays of it. */
export const bayed = ( n: number, long: number, from = 0 ): number[] => Array.from( { length: n }, ( _, k ) => from + ( k + 0.5 ) * long / n );
/** A regular ring whose sides lie so far from its middle. */
export const ringed = ( n: number, near: number, [ x, z ]: Corner = [ 0, 0 ] ): Corner[] => ringOf( n, 2 * near * Math.tan( Math.PI / n ) ).map( ( [ a, b ] ): Corner => [ a + x, b + z ] );

/** A field on a face that looks to the front. */
export const field = ( of: string, at: Vec, area: Panel[ 'area' ] ): Panel => ( { of, at, along: ALONG, out: OUT, area } );
/** A belt round something round, from one height to another. */
export const belt = ( of: string, [ x, z ]: Corner, radius: number, from: number, to: number ): Panel => ( { of, at: [ x, 0, z + radius ], along: ALONG, out: OUT, round: radius, area: oblongArea( - Math.PI * radius, Math.PI * radius, from, to ) } );
/** Bands round a face with corners, so high. */
export const girdled = ( of: string, corners: readonly Corner[], from: number, to: number ): Panel[] => corners.map( ( [ x, z ], i ) => { const [ u, w ] = corners[ ( i + 1 ) % corners.length ], l = Math.hypot( u - x, w - z ), d: Vec = [ ( u - x ) / l, 0, ( w - z ) / l ]; return { of, at: [ x, 0, z ] as Vec, along: d, out: [ - d[ 2 ], 0, d[ 0 ] ] as Vec, area: oblongArea( 0, l, from, to ) }; } );

/** What a tip carries: a finial of so many metres. */
export const tipped = ( [ x, y, z ]: Vec, high: number, of = 'finial' ): Post => ( { of, foot: [ x, y, z ], head: [ x, y + high, z ], radius: 0.06, corner: false } );

/** The curves a dome may have, as shares of its radius at the foot and of its height. `bulb`: it swells out over its foot and runs up into a point; `point`: two arcs that meet; `bowl`: rounder than half a ball is high; `loaf`: a lump of clay; `cone`: the point of a pencil. */
export const DOMES = {
	bulb: [ [ 1, 0 ], [ 1.05, 0.12 ], [ 1.075, 0.26 ], [ 1.03, 0.42 ], [ 0.88, 0.6 ], [ 0.6, 0.78 ], [ 0.27, 0.91 ], [ 0.08, 0.975 ], [ 0, 1 ] ],
	fluted: [ [ 1, 0 ], [ 1.035, 0.1 ], [ 1.045, 0.24 ], [ 1, 0.4 ], [ 0.87, 0.57 ], [ 0.62, 0.76 ], [ 0.33, 0.9 ], [ 0.12, 0.97 ], [ 0, 1 ] ],
	point: [ [ 1, 0 ], [ 0.985, 0.2 ], [ 0.93, 0.4 ], [ 0.81, 0.6 ], [ 0.6, 0.79 ], [ 0.32, 0.93 ], [ 0, 1 ] ],
	bowl: [ [ 1, 0 ], [ 0.98, 0.22 ], [ 0.9, 0.46 ], [ 0.75, 0.69 ], [ 0.52, 0.87 ], [ 0.27, 0.97 ], [ 0, 1 ] ],
	cone: [ [ 1, 0 ], [ 0.75, 0.25 ], [ 0.5, 0.5 ], [ 0.25, 0.75 ], [ 0, 1 ] ],
	loaf: [ [ 1, 0 ], [ 0.99, 0.24 ], [ 0.92, 0.5 ], [ 0.76, 0.74 ], [ 0.5, 0.91 ], [ 0.24, 0.985 ], [ 0, 1 ] ],
} as const satisfies Record<string, readonly Point[]>;
export interface Domed { at: Corner; /** where the drum begins, how high it is, and the dome */ foot: number; radius: number; drum: number; high: number; curve?: keyof typeof DOMES; of?: string; drumOf?: string; ribs?: { count: number; deep: number }; windows?: { n: number; wide: number; high: number; as?: string }; /** bands round the drum: from which share of it to which */ belts?: ReadonlyArray<readonly [ of: string, from: number, to: number ]>; /** honeycombs under the dome, growing out so far */ comb?: { reach: number; high: number; cells: number; tiers: number }; tip?: number; tipOf?: string; thick?: number; /** only the half on this side of its middle, from the front to the right: 0, 1, 2, 3 */ sides?: number }
/** A dome on its drum. The drum is as thick as the dome's foot. */
export function domed( { at, foot, radius, drum, high, curve = 'bulb', of = 'dome', drumOf = 'drum', ribs, windows, belts = [], comb, tip = 0.14 * high, tipOf, thick = 0.5 }: Domed ): Skeleton {

	const top = foot + drum, R = radius - ( comb?.reach ?? 0 ), vault: Vault = { of, as: 'dome', corners: box( 2 * radius, 2 * radius, at ), spring: top, rise: high, thick: 0.25, line: DOMES[ curve ].map( ( [ x, y ] ): Point => [ ( x - 0 ) * ( radius - 0.25 ), y * ( high - 0.25 ) ] ), ribs, seen: 'outside' };
	const walls = drum > 0.05 ? carried( { on: { round: R, at }, of: drumOf, thick, storeys: [ { high: drum, opens: windows ? [ [ arched( windows.as ?? 'window', bayed( windows.n, 360 ).map( ( a ) => a > 180 ? a - 360 : a ), windows.wide, Math.max( 0.3, 0.55 * drum - windows.high / 2 ), windows.high, windows.wide / 2, 'arc', { ring: Math.min( 0.24, 0.22 * windows.wide ) } ) ] ] : undefined } ] }, foot ) : bones();
	return together( walls, bones( { vaults: [ vault ], posts: tip ? [ tipped( [ at[ 0 ], top + high - 0.06, at[ 1 ] ], tip, tipOf ) ] : [], panels: belts.map( ( [ name, a, b ] ) => belt( name, at, R, foot + a * drum, foot + b * drum ) ), combs: comb ? [ { of: 'cornice', as: 'belt', at: [ at[ 0 ], top - comb.high, at[ 1 ] ], out: OUT, radius: R, reach: comb.reach, high: comb.high, cells: comb.cells, tiers: comb.tiers } ] : [] } ) );

}

export interface Slender { at: Corner; foot?: number; /** from below: how thick, how high, how many sides ( round if none ), what it is called; `belts`: covered from one share of it to another */ stages: ReadonlyArray<{ radius: number; high: number; sides?: number; of?: string; belts?: ReadonlyArray<readonly [ of: string, from: number, to: number ]>; opens?: readonly Opens[]; /** a balcony over it: how far it reaches out, how high its honeycomb is, the rail */ balcony?: { out: number; high: number; rail: number; cells?: number; tiers?: number } }>; cap: { as: 'cone' | 'dome' | 'none'; high: number; out?: number; curve?: keyof typeof DOMES; of?: string }; tip?: number; tipOf?: string; ribs?: Domed[ 'ribs' ] }
/** A tower for the call to prayer, or anything as slender. */
export function slender( { at, foot = 0, stages, cap, tip = 1.2, tipOf, ribs }: Slender ): Skeleton {

	const out: Skeleton[] = [];
	let y = foot, r = 1;
	for ( const { radius, high, sides, of = 'shaft', belts = [], opens: holes, balcony } of stages ) {

		r = radius;
		out.push( carried( { on: sides ? ringed( sides, radius, at ) : { round: radius, at }, of, thick: Math.min( 0.4, 0.7 * radius ), storeys: [ { high, opens: holes ? [ holes ] : undefined } ] }, y ) );
		out.push( bones( { panels: belts.flatMap( ( [ name, a, b ] ) => sides ? girdled( name, ringed( sides, radius, at ), y + a * high, y + b * high ) : [ belt( name, at, radius, y + a * high, y + b * high ) ] ) } ) );
		y += high;
		if ( balcony ) {

			const { out: by, high: tall, rail, cells = 16, tiers = 3 } = balcony, R = radius + by;
			out.push( bones( { combs: [ { of: 'balcony', as: 'belt', at: [ at[ 0 ], y - tall, at[ 1 ] ], out: OUT, radius: radius - 0.01, reach: by - 0.06, high: tall, cells, tiers, sides } ], floors: [ { as: 'landing', of: 'balcony', corners: ringed( 24, R, at ), holes: [], top: y + 0.14, thick: 0.14, way: [ 1, 0, 0 ] } ] } ), carried( { on: sides ? ringed( sides, R - 0.05, at ) : { round: R - 0.05, at }, of: 'gallery', thick: 0.1, storeys: [ { high: rail } ] }, y + 0.14 ) );

		}

	}
	if ( cap.as !== 'none' ) out.push( domed( { at, foot: y, radius: r + ( cap.out ?? 0.12 ), drum: 0, high: cap.high, curve: cap.as === 'cone' ? 'cone' : cap.curve ?? 'bulb', of: cap.of ?? ( cap.as === 'cone' ? 'cone' : 'cupola' ), tip, tipOf, ribs } ) );
	return together( ...out );

}

export interface Portal {
	/** the slab: how wide, how high, how far it stands before what is behind it */
	wide: number;
	high: number;
	thick: number;
	/** the arch: half of it, up to where it springs, how far it rises, how it is struck, how deep the niche is */
	half: number;
	spring: number;
	rise: number;
	arch?: Arched;
	deep: number;
	/** how much of an oblong the niche's head is, 0 a half circle */
	square?: number;
	comb?: { cells: number; tiers: number } | null;
	/** the bands of the frame, from without; whether the corners over the arch are a field of their own; how high the dado in the niche is */
	bands?: ReadonlyArray<readonly [ of: string, wide: number ]>;
	dado?: number;
	/** what opens in the niche's back, from its left end, and what in its sides */
	opens?: readonly Opens[];
	sides?: readonly Opens[];
	/** what opens in the slab beside the arch: niches one over the other */
	beside?: readonly Opens[];
	/** how thick the niche's walls are */
	inner?: number;
	/** a ribbon along its head */
	crown?: Skeleton | null;
	of?: string;
	roof?: boolean;
}
/** A portal, the middle of its foot at 0, its front looking to the front in the plane of z 0. */
export function portal( { wide, high, thick, half, spring, rise, arch = 'tudor', deep, square = 0.6, comb = { cells: 8, tiers: 5 }, bands = [], dado = 0, opens: back = [], sides = [], beside = [], inner = 0.6, of = 'portal', roof = true }: Portal ): Skeleton {

	const opening: Opens = { as: 'bare', at: wide / 2, wide: 2 * half, foot: 0, high: spring, arch, rise, ring: 0.3 }, slab = carried( { on: box( wide, deep + inner, [ 0, - ( deep + inner ) / 2 ] ), of: [ of, `${ of } side`, null, `${ of } side` ], thick: [ thick, Math.min( 1, ( wide / 2 - half ) / 2 ), 0.5, Math.min( 1, ( wide / 2 - half ) / 2 ) ], storeys: [ { high, opens: [ [ opening, ...beside ] ] } ] } );
	// (the niche: three walls that are seen from within, the honeycomb over them)
	const a = half + inner, y1 = spring + rise + 0.4, niche = carried( { on: [ [ - a, - thick ], [ a, - thick ], [ a, - deep - inner ], [ - a, - deep - inner ] ], of: [ null, 'niche', 'niche', 'niche' ], thick: inner, storeys: [ { high: y1, opens: [ undefined, sides, back.map( ( o ) => ( { ...o, at: Array.isArray( o.at ) ? o.at.map( ( v ) => v + inner ) : ( o.at as number ) + inner } ) ), sides ] } ] } );
	const hood: Comb[] = comb ? [ { of: 'hood', as: 'hood', at: [ 0, spring, - thick + 0.01 ], out: OUT, half: half - 0.005, rise, arch, cells: comb.cells, tiers: comb.tiers, deep: deep - thick, square } ] : [], total = bands.reduce( ( s, b ) => s + b[ 1 ], 0 ), x = wide / 2, inside: [ number, number, number, number ] = [ - x + total, x - total, 0, high - total ];
	const panels: Panel[] = [ ...framing( [ - x, x, 0, high ], bands ).map( ( { of: name, area } ) => field( name, [ 0, 0, 0 ], area ) ), ...bands.length ? [ field( 'spandrel', [ 0, 0, 0 ], spandrels( { arch, wide: 2 * half, spring, rise }, 0, 0.16, [ inside[ 0 ], inside[ 1 ], spring, inside[ 3 ] ] ) ) ] : [] ];
	if ( bands.length ) for ( const e of [ - 1, 1 ] ) if ( inside[ 1 ] - half > 0.2 && ! beside.length ) panels.push( field( 'jamb', [ 0, 0, 0 ], oblongArea( ...( e < 0 ? [ inside[ 0 ], - half - 0.16 ] : [ half + 0.16, inside[ 1 ] ] ) as [ number, number ], 0, spring ) ) );
	const holes = ( list: readonly Opens[], from: number, mirrored = false ) => list.flatMap( ( o ) => ( Array.isArray( o.at ) ? o.at as number[] : [ o.at as number ] ).map( ( s ) => archArea( { arch: o.arch ?? 'flat', wide: o.wide, foot: o.foot ?? 0, spring: ( o.foot ?? 0 ) + o.high, rise: o.arch ? o.rise ?? o.wide / 2 : 0.001 }, mirrored ? from - s : from + s, 0.12 ) ) );
	const lined = ( name: string, y0: number, top: number ) => { const cut = ( hs: ReturnType<typeof holes> ) => hs.filter( ( h ) => Math.min( ...h.map( ( p ) => p[ 1 ] ) ) < top && Math.max( ...h.map( ( p ) => p[ 1 ] ) ) > y0 ); panels.push( { of: name, at: [ 0, 0, - deep ], along: ALONG, out: OUT, area: { ...oblongArea( - half, half, y0, top ), holes: cut( holes( back, half, true ) ) } }, { of: name, at: [ - half, 0, - thick ], along: [ 0, 0, - 1 ], out: [ 1, 0, 0 ], area: { ...oblongArea( 0, deep - thick, y0, top ), holes: cut( holes( sides, deep - thick, true ) ) } }, { of: name, at: [ half, 0, - deep ], along: [ 0, 0, 1 ], out: [ - 1, 0, 0 ], area: { ...oblongArea( 0, deep - thick, y0, top ), holes: cut( holes( sides, deep - thick, true ) ) } } ); };
	if ( dado ) { lined( 'dado', 0, dado ); lined( 'nichewall', dado, spring + 0.02 ); }
	// (the moulding that runs up and over the arch)
	const flat = roof ? [ { as: 'roof' as const, of: 'roof', corners: box( wide - 0.1, deep + inner - 0.1, [ 0, - ( deep + inner ) / 2 ] ), holes: [], top: high - 0.02, thick: 0.25, way: [ 1, 0, 0 ] as Vec } ] : [];
	return together( slab, niche, bones( { combs: hood, panels, floors: flat, openings: bands.length ? [ { as: 'rope', at: [ 0, 0, 0 ], along: ALONG, out: OUT, thick, hole: { at: 0, wide: 2 * half, foot: 0, head: spring, arch, rise } } ] : [] } ) );

}

export interface Fronted { n: number; bay: number; /** each storey: how high, its arch's breadth, where it springs, its rise, what stands in it, how deep it is */ storeys: ReadonlyArray<{ high: number; wide: number; spring: number; rise: number; as: string; foot?: number }>; thick?: number; arch?: Arched; /** covered: the corners over each arch, the piers */ dressed?: boolean; of?: string; deep?: number; /** what opens in its two ends, from where the front is */ ends?: readonly Opens[]; /** it leans against another wall and has none of its own at the back */ leans?: boolean }
/** A front of so many bays, an arch in each, in one storey or several, its left end at 0: the side of a court. */
export function fronted( { n, bay, storeys, thick = 1.4, arch = 'tudor', dressed = true, of = 'court', deep = 5, ends, leans = false }: Fronted ): Skeleton {

	const long = n * bay, high = storeys.reduce( ( s, q ) => s + q.high, 0 ), out = carried( { on: box( long, deep, [ long / 2, - deep / 2 ] ), of: [ of, 'wall', leans ? null : 'wall', 'wall' ], thick: [ thick, 0.6, 0.6, 0.6 ], storeys: storeys.map( ( q ) => ( { high: q.high, opens: [ [ arched( q.as, bayed( n, long ), q.wide, q.foot ?? 0, q.spring - ( q.foot ?? 0 ), q.rise, arch ) ], ends, undefined, ends ] } ) ) } ), panels: Panel[] = [];
	let y = 0;
	for ( const q of storeys ) {

		if ( dressed ) for ( let k = 0; k < n; k ++ ) { const x0 = k * bay, m = ( bay - q.wide ) / 2 * 0.42; panels.push( field( 'corners', [ 0, y, 0 ], spandrels( { arch, wide: q.wide, spring: q.spring, rise: q.rise }, x0 + bay / 2, 0.1, [ x0 + m, x0 + bay - m, q.spring, q.high - 0.35 ] ) ), ...framing( [ x0, x0 + bay, 0, q.high ], [ [ 'edging', m ] ] ).map( ( { of: name, area } ) => field( name, [ 0, y, 0 ], area ) ) ); }
		y += q.high;

	}
	return together( out, bones( { panels, floors: [ { as: 'roof', of: 'roof', corners: box( long - 0.2, deep - 0.2, [ long / 2, - deep / 2 ] ), holes: [], top: high - 0.02, thick: 0.25, way: [ 1, 0, 0 ] } ] } ) );

}

/** A row of posts and what lies on it, or anything else, so often along x. */
export const repeated = ( one: Skeleton, places: ReadonlyArray<readonly [ x: number, y: number, z: number, turn?: number ]> ): Skeleton => together( ...places.map( ( [ x, y, z, turn = 0 ] ) => moved( one, [ x, y, z ], turn ) ) );
/** Ground laid with something, its upper side at `top`. */
export const paved = ( wide: number, deep: number, at: Corner = [ 0, 0 ], top = 0, of = 'paved', holes: Corner[][] = [] ): Skeleton => bones( { floors: [ { as: 'floor', of, corners: box( wide, deep, at ), holes, top, thick: 0.2, way: [ 1, 0, 0 ] } ] } );
/** A basin let into the ground, its rim a hand high. */
export const basin = ( wide: number, deep: number, at: Corner = [ 0, 0 ], sides = 4 ): Skeleton => { const on = sides === 4 ? box( wide, deep, at ) : ringed( sides, wide / 2, at ); return together( carried( { on, of: 'basin', thick: 0.35, storeys: [ { high: 0.4 } ] } ), bones( { floors: [ { as: 'floor', of: 'water', corners: sides === 4 ? box( wide - 0.6, deep - 0.6, at ) : ringed( sides, wide / 2 - 0.3, at ), holes: [], top: 0.3, thick: 0.05, way: [ 1, 0, 0 ] } ] } ) ); };
/** Walls whose names have been changed. */
export const renamed = ( s: Skeleton, names: Readonly<Record<string, string>> ): Skeleton => ( { ...s, walls: s.walls.map( ( w ): Wall => ( { ...w, of: names[ w.of ?? '' ] ?? w.of } ) ) } );
