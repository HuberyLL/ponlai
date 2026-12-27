// How people build on when they have no room: what has been hung on, stood on and led along a finished house since it
// was new, by one number.
//
// It asks a house for its walls, its windows and its flat roofs and knows nothing else of it, so any house of any age
// can be grown over. A window may get a cage, a room of its own on brackets, a small roof, a machine under it; a wall
// its bundles of pipes and cables and its signs; a roof huts, tanks, aerials and washing. Each has something that
// holds it, and what needs water or current is led to the nearest bundle that has them.
//
// Every single thing knows how much has to have been built on before its turn comes ( `need`, 0 to 1 ). They come in
// that order, as they did in time, and each takes only the room the earlier ones have left. So with a higher number
// there is more, and nothing that stood there before has moved; only what a room was built round is gone from there,
// and a room has windows of its own, on which people hang things in their turn. What came early is weathered most.
//
// Nothing here says what anything is made of.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Floor, type Led, type LedFace, Leads, type LeadPlan, type LedTo, type Oblong, type Opening, type Skeleton, type Wall, boundsOf, bones, crossingsAt, facesOfWalls, gridded, heaped, moved, skeletonsTogether as together, walledIn, within } from '../../../../packages/render/building.ts';

/** A thing that is made by itself: `at` the middle of its foot on what it is fixed to or stands on; it looks toward `along` × `up`. `older`: how long it has been there, 0 to 1. */
export interface Put { of: string; at: Vec; along: Vec; up: Vec; wide: number; high: number; deep: number; seed: number; older: number }
/** A cable or a line between two places, hanging so far down in its middle. */
export interface Slung { of: string; from: Vec; to: Vec; sag: number; radius: number }
/** A sign: a flat box on a wall, or one that stands out from it over the street. `at`: the middle of its foot; it is read along `along`, and from behind as well if it has two faces. `text`: which of the names on the list; `as`: how it is lit. */
export interface Sign { at: Vec; along: Vec; up: Vec; wide: number; high: number; deep: number; as: 'box' | 'tubes' | 'screen' | 'board'; faces: 1 | 2; text: number; seed: number; older: number; down: boolean }
/** What was added, for whoever wants to see that nothing hangs in the air: `held` by how many things, `fed` by what, `null` if it needs nothing. */
export interface Said { what: string; need: number; at: Vec; held: number; fed: string | null }
/** A sheet that shines all over, as thin as cloth and bent as one likes: along `line` at its foot, `high` up from there; it looks to the right hand of its way ( toward `along` × `up` ). `picture`: which of those on the list. One of the two things that nobody can make yet. */
export interface Shown { line: Vec[]; high: number; picture: number; seed: number; older: number }
export interface Grown { bones: Skeleton; puts: Put[]; leads: Led[]; slung: Slung[]; signs: Sign[]; shown: Shown[]; said: Said[] }
export const nothing = (): Grown => ( { bones: bones(), puts: [], leads: [], slung: [], signs: [], shown: [], said: [] } );
export const allGrown = ( ...all: readonly Grown[] ): Grown => ( { bones: together( ...all.map( ( g ) => g.bones ) ), puts: all.flatMap( ( g ) => g.puts ), leads: all.flatMap( ( g ) => g.leads ), slung: all.flatMap( ( g ) => g.slung ), signs: all.flatMap( ( g ) => g.signs ), shown: all.flatMap( ( g ) => g.shown ), said: all.flatMap( ( g ) => g.said ) } );
/** The same elsewhere, as `moved` moves a skeleton. */
export function movedGrown( g: Grown, by: Readonly<Vec>, turn = 0 ): Grown {

	const c = Math.cos( turn ), d = Math.sin( turn ), way = ( [ x, y, z ]: Readonly<Vec> ): Vec => [ x * c + z * d, y, z * c - x * d ], at = ( v: Readonly<Vec> ): Vec => { const [ x, y, z ] = way( v ); return [ x + by[ 0 ], y + by[ 1 ], z + by[ 2 ] ]; };
	return {
		bones: moved( g.bones, by, turn ), puts: g.puts.map( ( p ) => ( { ...p, at: at( p.at ), along: way( p.along ), up: way( p.up ) } ) ), slung: g.slung.map( ( s ) => ( { ...s, from: at( s.from ), to: at( s.to ) } ) ), signs: g.signs.map( ( s ) => ( { ...s, at: at( s.at ), along: way( s.along ), up: way( s.up ) } ) ), shown: g.shown.map( ( s ) => ( { ...s, line: s.line.map( at ) } ) ), said: g.said.map( ( s ) => ( { ...s, at: at( s.at ) } ) ),
		leads: g.leads.map( ( l ) => ( { ...l, line: l.line.map( at ), strands: l.strands.map( ( s ) => ( { ...s, line: s.line.map( at ), out: way( s.out ), pieces: s.pieces.map( ( p ) => p.as === 'straight' ? { ...p, from: at( p.from ), to: at( p.to ), out: way( p.out ) } : { ...p, at: at( p.at ), into: way( p.into ), onto: way( p.onto ) } ) } ) ), holds: l.holds.map( ( h ) => ( { ...h, at: at( h.at ), along: way( h.along ), side: way( h.side ), out: way( h.out ) } ) ) } ) ),
	};

}

/** `much`: how much was added, 0 nothing, 1 all there is room for. `walls`: whether a wall is built on, if not all are that stand free; `street`: how high the ground lies before it; `rooms`: how eager people are to hang out rooms, `roof`: to live on the roof, `signs`: to hang out signs ( 1 as usual, 0 never ); `texts`: how many names there are; `across`: places on the houses over the way that cables go to; `keep`: solids nothing may stand in; `reach`: how far a sign may stand out, `low`: how high the lowest hang, `big`: how large they are ( 1 as over a street, 0.3 as in an alley ); `cages`: how many keep their windows behind bars; `shine`: how eager they are for sheets that shine, `air`: how much comes to them by air ( 1 much, 0 nothing ), `raise`: to put whole storeys on the roof. */
export interface AddedPlan { much: number; seed?: number; walls?: ( out: Vec, at: Vec ) => boolean; street?: number; rooms?: number; roof?: number; signs?: number; lit?: number; texts?: number; across?: readonly Vec[]; keep?: readonly Solid[]; reach?: number; low?: number; big?: number; cages?: number; shine?: number; air?: number; raise?: number }

// ---- what takes room

/** What stands somewhere, from above a ring of corners, and from where to where it is high. */
export interface Solid { ring: readonly Corner[]; low: number; top: number }
const plus = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ], less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => plus( a, b, - 1 ), dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], Y: Vec = [ 0, 1, 0 ];
/** Along a wall, a strip `wide` broad on both sides of its line. */
const strip = ( a: Readonly<Vec>, b: Readonly<Vec>, half: number ): Corner[] => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) || 1, u = ( b[ 0 ] - a[ 0 ] ) / l * half, v = ( b[ 2 ] - a[ 2 ] ) / l * half; return [ [ a[ 0 ] - v, a[ 2 ] + u ], [ b[ 0 ] - v, b[ 2 ] + u ], [ b[ 0 ] + v, b[ 2 ] - u ], [ a[ 0 ] + v, a[ 2 ] - u ] ]; };
const around = ( [ x, z ]: Corner, r: number ): Corner[] => [ [ x - r, z + r ], [ x + r, z + r ], [ x + r, z - r ], [ x - r, z - r ] ];
export function solidsOf( { walls, floors, flights, posts, bars, rails, fronts }: Skeleton ): Solid[] {

	return [
		...walls.map( ( w ) => ( { ring: strip( w.from, w.to, w.thick / 2 ), low: w.from[ 1 ], top: w.from[ 1 ] + Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ) } ) ), ...floors.map( ( f ) => ( { ring: f.corners, low: f.top - f.thick, top: f.top } ) ),
		...flights.map( ( f ) => ( { ring: strip( f.from, f.to, f.wide / 2 ), low: Math.min( f.from[ 1 ], f.to[ 1 ] ) - 0.3, top: Math.max( f.from[ 1 ], f.to[ 1 ] ) + 1.1 } ) ), ...posts.map( ( p ) => ( { ring: around( [ p.foot[ 0 ], p.foot[ 2 ] ], p.wide ? Math.max( ...p.wide ) : p.radius ), low: p.foot[ 1 ], top: p.head[ 1 ] } ) ),
		...bars.map( ( b ) => ( { ring: Math.hypot( b.to[ 0 ] - b.from[ 0 ], b.to[ 2 ] - b.from[ 2 ] ) < 0.02 ? around( [ b.from[ 0 ], b.from[ 2 ] ], b.wide / 2 ) : strip( b.from, b.to, b.wide / 2 ), low: Math.min( b.from[ 1 ], b.to[ 1 ] ) - b.high / 2, top: Math.max( b.from[ 1 ], b.to[ 1 ] ) + b.high / 2 } ) ),
		...rails.flatMap( ( r ) => r.line.slice( 1 ).map( ( q, k ) => ( { ring: strip( r.line[ k ], q, 0.05 ), low: Math.min( q[ 1 ], r.line[ k ][ 1 ] ), top: Math.max( q[ 1 ], r.line[ k ][ 1 ] ) + r.high } ) ) ), ...fronts.filter( ( f ) => Math.abs( f.out[ 1 ] ) < 0.3 ).map( ( f ) => ( { ring: strip( f.from, f.to, 0.06 ), low: f.from[ 1 ], top: f.from[ 1 ] + f.up[ f.up.length - 1 ] } ) ),
	];

}
/** Whether two of them stand in one another by more than `by`. */
export function meets( a: Solid, b: Solid, by = 0.03 ): boolean {

	if ( Math.min( a.top, b.top ) - Math.max( a.low, b.low ) < by ) return false;
	for ( const ring of [ a.ring, b.ring ] ) for ( let i = 0; i < ring.length; i ++ ) {

		const p = ring[ i ], q = ring[ ( i + 1 ) % ring.length ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] );
		if ( l < 1e-6 ) continue;
		const n: Corner = [ ( q[ 1 ] - p[ 1 ] ) / l, - ( q[ 0 ] - p[ 0 ] ) / l ], [ u, v ] = [ a.ring, b.ring ].map( ( r ) => { const d = r.map( ( c ) => c[ 0 ] * n[ 0 ] + c[ 1 ] * n[ 1 ] ); return [ Math.min( ...d ), Math.max( ...d ) ]; } );
		if ( Math.min( u[ 1 ], v[ 1 ] ) - Math.max( u[ 0 ], v[ 0 ] ) < by ) return false;

	}
	return true;

}

// ---- a wall one can hang something on

interface Window { o: Oblong; /** how high it lies over the floor within; how high that storey is */ sill: number; storey: number; door: boolean; of?: string }
interface Site { at: Vec; along: Vec; out: Vec; long: number; high: number; windows: Window[]; taken: Array<{ o: Oblong; deep: number }>; key: string }
const on = ( s: Pick<Site, 'at' | 'along' | 'out'>, a: number, b: number, c = 0 ): Vec => [ s.at[ 0 ] + s.along[ 0 ] * a + s.out[ 0 ] * c, s.at[ 1 ] + b, s.at[ 2 ] + s.along[ 2 ] * a + s.out[ 2 ] * c ];
const flat = ( s: Site, a: number, c: number ): Corner => { const p = on( s, a, 0, c ); return [ p[ 0 ], p[ 2 ] ]; };
/** The part of a solid that stands before a face no further off than from `near` to `far`, as an oblong of the face. */
function shadowOf( s: Pick<Site, 'at' | 'along' | 'out' | 'long' | 'high'>, { ring, low, top }: Solid, near: number, far: number ): Oblong | null {

	const p = ring.map( ( [ x, z ] ) => { const w: Vec = [ x - s.at[ 0 ], 0, z - s.at[ 2 ] ]; return [ dot( w, s.along ), dot( w, s.out ) ] as const; } ), inside: number[] = [];
	p.forEach( ( a, i ) => { const b = p[ ( i + 1 ) % p.length ]; if ( a[ 1 ] >= near && a[ 1 ] <= far ) inside.push( a[ 0 ] ); for ( const c of [ near, far ] ) if ( a[ 1 ] < c !== b[ 1 ] < c ) inside.push( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( c - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) ); } );
	if ( inside.length < 2 ) return null;
	const o: Oblong = [ Math.min( ...inside ), Math.max( ...inside ), low - s.at[ 1 ], top - s.at[ 1 ] ];
	return o[ 1 ] < 0.01 || o[ 0 ] > s.long - 0.01 || o[ 3 ] < 0.01 || o[ 2 ] > s.high - 0.01 ? null : o;

}
const over = ( [ a, b, c, d ]: Oblong, [ p, q, r, s ]: Oblong, by = 0 ) => a < q - by && b > p + by && c < s - by && d > r + by;
const wider = ( [ a, b, c, d ]: Oblong, by: number ): Oblong => [ a - by, b + by, c - by, d + by ];

/** Numbers from 0 to 1 that hang on nothing but what is asked. */
function lotOf( ...of: readonly number[] ): number { let h = 0x811C9DC5; for ( const v of of ) { h = Math.imul( h ^ ( Math.round( v * 100 ) | 0 ), 0x01000193 ); h ^= h >>> 13; } h = Math.imul( h ^ h >>> 15, 0x85EBCA6B ); h ^= h >>> 12; h = Math.imul( h, 0x9E3779B1 ); return ( ( h ^ h >>> 16 ) >>> 0 ) / 4294967296; }

/** What the bundles are of: drain; water and gas; current and what else comes by wire. */
const BUNDLES: ReadonlyArray<readonly [ of: string, plan: LeadPlan ]> = [
	[ 'drain', { of: 'riser', strands: [ { of: 'drain', radius: 0.055 }, { of: 'waste', radius: 0.03 } ], off: 0.035, gap: 0.05, bend: 0.12, every: 1.5 } ],
	[ 'water', { of: 'riser', strands: [ { of: 'water', radius: 0.02 }, { of: 'water', radius: 0.02 }, { of: 'gas', radius: 0.026 }, { of: 'water', radius: 0.014 } ], gap: 0.045, off: 0.04, bend: 0.07, every: 1.4 } ],
	[ 'power', { of: 'riser', strands: [ 0.011, 0.007, 0.014, 0.008, 0.011, 0.006, 0.009 ].map( ( radius ) => ( { of: 'cable', radius } ) ), gap: 0.012, off: 0.03, bend: 0.09, every: 0.9 } ],
	[ 'duct', { of: 'riser', strands: [ { of: 'duct', radius: 0.16 } ], off: 0.08, bend: 0.22, every: 2.2 } ],
];
const FEEDS: Readonly<Record<string, LeadPlan>> = {
	cooler: { of: 'feed', strands: [ { of: 'hose', radius: 0.011 }, { of: 'wrapped', radius: 0.018 }, { of: 'cable', radius: 0.006 } ], gap: 0.008, off: 0.012, bend: 0.06, every: 0.8, most: 14 }, room: { of: 'feed', strands: [ { of: 'waste', radius: 0.027 }, { of: 'water', radius: 0.012 }, { of: 'cable', radius: 0.008 } ], gap: 0.03, off: 0.02, bend: 0.06, every: 1, most: 16 },
	light: { of: 'feed', strands: [ { of: 'cable', radius: 0.007 } ], off: 0.008, bend: 0.05, every: 0.7, most: 18 }, tank: { of: 'feed', strands: [ { of: 'water', radius: 0.022 }, { of: 'water', radius: 0.017 } ], gap: 0.05, off: 0.03, bend: 0.07, every: 1.2, most: 40 }, wires: { of: 'feed', strands: [ 0.008, 0.012, 0.006, 0.009 ].map( ( radius ) => ( { of: 'cable', radius } ) ), gap: 0.01, off: 0.02, bend: 0.08, every: 0.8, most: 60 },
};

/** Builds on. */
export function addedTo( house: Skeleton, plan: AddedPlan ): Grown {

	const { much, seed = 1, walls: chosen, street = 0, rooms = 1, roof = 1, signs = 1, lit = 1, texts = 1, across = [], keep = [], reach = 2.6, low = 3.3, big = 1, cages = 1, shine = 0.2, air = 0.3, raise = 0.8 } = plan, out = nothing();
	if ( much <= 0 ) return out;
	const own = solidsOf( house ), solids: Solid[] = [ ...own, ...keep ], walls = heaped( house.walls.filter( ( w ) => ! w.about && ( w.as === 'wall' || w.as === 'gable' ) ) ), faces = facesOfWalls( walls ).filter( ( f ) => f.as === 'front' ), skins = house.walls.filter( ( w ) => w.as === 'wall' ), sites: Site[] = [], net: LedFace[] = [];

	// ---- the walls that are seen, what stands before them, their windows
	for ( const f of faces ) {

		const parapet = f.high < 1.6, s: Site = { at: f.at, along: f.along, out: f.out, long: f.long, high: f.high, windows: [], taken: [], key: `wall ${ sites.length }` };
		if ( f.long < 0.35 || chosen && ! chosen( f.out, on( s, f.long / 2, 0 ) ) ) continue;
		// ( another wall right before it shuts it off: a closed balcony, the neighbour )
		const shut = [ ...skins.filter( ( w ) => dot( w.out, f.out ) > 0.95 ).map( ( w ) => shadowOf( s, { ring: strip( w.from, w.to, w.thick / 2 ), low: w.from[ 1 ] - 0.15, top: w.from[ 1 ] + w.head[ 0 ][ 1 ] + 0.05 }, 0.3, 2.6 ) ), ...keep.map( ( k ) => shadowOf( s, k, 0.02, 0.5 ) ) ].flatMap( ( o ) => o ? [ o ] : [] );
		if ( shut.some( ( o ) => o[ 0 ] < 0.1 && o[ 1 ] > f.long - 0.1 && o[ 2 ] < 0.2 && o[ 3 ] > f.high - 0.2 ) ) continue;
		for ( const o of shut ) s.taken.push( { o, deep: 9 } );
		const before = own.flatMap( ( q ) => { const o = shadowOf( s, q, 0.03, 0.3 ); return o ? [ o ] : []; } );
		for ( const o of f.holes ) {

			const mid = on( s, ( o[ 0 ] + o[ 1 ] ) / 2, ( o[ 2 ] + o[ 3 ] ) / 2, - 0.6 ), y = f.at[ 1 ] + o[ 2 ];
			if ( shut.some( ( q ) => over( o, q, 0.1 ) ) ) continue;
			let [ foot, head ] = [ street, Infinity ];
			for ( const g of house.floors ) if ( within( g, mid[ 0 ], mid[ 2 ] ) > 0 ) { if ( g.top < mid[ 1 ] && g.top > foot ) foot = g.top; if ( g.top > mid[ 1 ] && g.top < head ) head = g.top; }
			s.windows.push( { o, sill: y - foot, storey: Math.min( 4.5, head - foot ), door: y - foot < 0.3 } );

		}
		if ( ! parapet ) sites.push( s );
		net.push( { at: f.at, along: f.along, up: Y, long: f.long, high: f.high, but: [ ...f.holes.map( ( o ) => wider( o, 0.05 ) ), ...before, ...shut ], of: parapet ? 'parapet' : s.key } );
		if ( parapet ) {

			const thick = walls.find( ( w ) => Math.abs( dot( w.out, f.out ) ) > 0.99 && Math.abs( w.from[ 1 ] - f.at[ 1 ] ) < 0.01 && Math.abs( dot( less( w.from, f.at ), f.out ) + w.thick / 2 ) < 0.02 )?.thick ?? 0.2, back: Vec = [ - f.along[ 0 ], 0, - f.along[ 2 ] ];
			net.push( { at: on( s, 0, f.high ), along: f.along, up: [ - f.out[ 0 ], 0, - f.out[ 2 ] ], long: f.long, high: thick, of: 'coping' }, { at: on( s, f.long, 0, - thick ), along: back, up: Y, long: f.long, high: f.high, of: 'inside' } );

		}

	}
	// ---- the roofs under open sky
	const roofs = house.floors.filter( ( f ) => f.as === 'roof' && ! house.floors.some( ( g ) => g.top > f.top + 0.5 && g !== f && within( g, ...middleOf( f ) ) > 0.5 ) );
	for ( const f of roofs ) {

		const [ x0, x1, z0, z1 ] = boundsOf( f ), but: Oblong[] = [], s = { at: [ x0, f.top, z1 ] as Vec, along: [ 1, 0, 0 ] as Vec, out: Y };
		for ( let b = 0; b < z1 - z0; b += 0.3 ) { const c = crossingsAt( { corners: f.corners, holes: f.holes }, z1 - b - 0.15 ), at = [ x0, ...c.flat(), x1 ]; for ( let k = 0; k < at.length; k += 2 ) if ( at[ k + 1 ] - at[ k ] > 0.05 ) but.push( [ at[ k ] - x0, at[ k + 1 ] - x0, b, b + 0.3 ] ); }
		for ( const q of own ) if ( q.low < f.top + 0.3 && q.top > f.top + 0.05 ) { const [ a, b, c, d ] = boundsOf( { corners: q.ring } ); if ( b > x0 + 0.05 && a < x1 - 0.05 && d > z0 + 0.05 && c < z1 - 0.05 ) but.push( [ a - x0, b - x0, z1 - d, z1 - c ] ); }
		net.push( { ...s, up: [ 0, 0, - 1 ], long: x1 - x0, high: z1 - z0, but, of: 'roof' } );

	}
	const leads = new Leads( net );

	// ---- one after the other
	const queue: Array<{ need: number; go: ( older: number ) => void }> = [], later = ( need: number, go: ( older: number ) => void ) => { if ( need <= much ) { let k = queue.length; while ( k > 0 && queue[ k - 1 ].need < need ) k --; queue.splice( k, 0, { need, go } ); } };
	const lead = ( p: LeadPlan, from: Vec, to: LedTo ): Led | null => {

		const l = leads.lead( p, from, to );
		if ( ! l ) return null;
		out.leads.push( l );
		for ( let k = 1; k < l.line.length; k ++ ) for ( const s of sites ) { const [ a, b ] = [ l.line[ k - 1 ], l.line[ k ] ].map( ( v ) => less( v, s.at ) ); if ( Math.abs( dot( a, s.out ) ) < 0.03 && Math.abs( dot( b, s.out ) ) < 0.03 ) { const [ p0, p1 ] = [ dot( a, s.along ), dot( b, s.along ) ], h = l.wide / 2 + 0.03; if ( Math.max( p0, p1 ) > - 0.05 && Math.min( p0, p1 ) < s.long + 0.05 ) s.taken.push( { o: [ Math.min( p0, p1 ) - h, Math.max( p0, p1 ) + h, Math.min( a[ 1 ], b[ 1 ] ) - h, Math.max( a[ 1 ], b[ 1 ] ) + h ], deep: 0.2 } ); } }
		return l;

	};
	/** Whether there is room on a wall for so much, so far out: not before another window, nor before anything that was there. */
	const free = ( s: Site, o: Oblong, deep: number, window?: Window | readonly Window[], but?: { solids: ReadonlySet<unknown>; taken: ( t: Site[ 'taken' ][ 0 ] ) => boolean } ): Solid | null => {

		if ( o[ 0 ] < 0.02 || o[ 1 ] > s.long - 0.02 || o[ 3 ] > s.high + 0.02 || s.at[ 1 ] + o[ 2 ] < street + 0.05 || s.windows.some( ( w ) => w !== window && ! ( Array.isArray( window ) && window.includes( w ) ) && over( o, w.o, - 0.03 ) ) || s.taken.some( ( t ) => ! but?.taken( t ) && over( o, t.o ) ) ) return null;
		const solid: Solid = { ring: [ flat( s, o[ 0 ], deep ), flat( s, o[ 1 ], deep ), flat( s, o[ 1 ], 0.05 ), flat( s, o[ 0 ], 0.05 ) ], low: s.at[ 1 ] + o[ 2 ], top: s.at[ 1 ] + o[ 3 ] };
		return solids.some( ( q ) => ! but?.solids.has( q ) && meets( q, solid ) ) ? null : solid;

	};
	const take = ( s: Site, o: Oblong, deep: number, solid: Solid | null ) => { s.taken.push( { o, deep } ); if ( solid ) solids.push( solid ); leads.keep( on( s, ( o[ 0 ] + o[ 1 ] ) / 2, ( o[ 2 ] + o[ 3 ] ) / 2 ), [ ( o[ 0 ] - o[ 1 ] ) / 2, ( o[ 1 ] - o[ 0 ] ) / 2, ( o[ 2 ] - o[ 3 ] ) / 2, ( o[ 3 ] - o[ 2 ] ) / 2 ] ); };
	/** What hangs before a window or stands on a roof and would have to go if a room were built there. */
	const hangs = new Map<object, Array<{ solids: ReadonlySet<unknown>; taken: ReadonlySet<unknown>; gone: () => void }>>(), dropped = <T>( from: T[], what: ReadonlySet<T> ) => { for ( let k = from.length - 1; k >= 0; k -- ) if ( what.has( from[ k ] ) ) from.splice( k, 1 ); };
	const hung = ( on: object, taken: Site[ 'taken' ] | null, go: () => void ) => {

		const all: unknown[][] = [ out.puts, out.bones.bars, out.bones.rails, out.slung, out.said, solids, ...taken ? [ taken ] : [] ], was = all.map( ( a ) => a.length );
		go();
		const news = all.map( ( a, k ) => new Set( a.slice( was[ k ] ) ) );
		if ( news.some( ( n ) => n.size ) ) hangs.set( on, [ ...hangs.get( on ) ?? [], { solids: news[ 5 ], taken: news[ 6 ] ?? new Set(), gone: () => [ out.puts, out.bones.bars, out.bones.rails, out.slung, out.said, solids, ...taken ? [ taken ] : [] ].forEach( ( a, k ) => dropped( a as unknown[], news[ k ] ) ) } ] );

	};
	const onWindow = ( s: Site, w: Window, need: number, go: ( older: number ) => void ) => later( need, ( older ) => hung( w, s.taken, () => go( older ) ) );
	/** All that hangs before some windows: a room built there takes its place. What runs up the wall goes on through the room. */
	const instead = ( of: ReadonlyArray<object> ) => { const all = of.flatMap( ( w ) => hangs.get( w ) ?? [] ), gone = new Set( all.flatMap( ( h ) => [ ...h.solids ] ) ), free = new Set( all.flatMap( ( h ) => [ ...h.taken ] ) ); return { solids: gone, taken: ( t: Site[ 'taken' ][ 0 ] ) => t.deep === 0.2 || free.has( t ), gone: () => { all.forEach( ( h ) => h.gone() ); of.forEach( ( w ) => hangs.delete( w ) ); } }; };
	const put = ( of: string, at: Vec, along: Vec, size: readonly [ number, number, number ], older: number, lot: number, up = Y ) => out.puts.push( { of, at, along, up, wide: size[ 0 ], high: size[ 1 ], deep: size[ 2 ], seed: Math.floor( lot * 1e6 ), older } );
	const say = ( what: string, need: number, at: Vec, held: number, fed: Said[ 'fed' ] ) => { out.said.push( { what, need, at, held, fed } ); };
	const bar = ( of: string, from: Vec, to: Vec, high: number, wide = high ) => out.bones.bars.push( { as: 'strut', from, to, high, wide, of } );

	// ---- a machine for cool air: under the window, beside it, over it
	const cooled = ( s: Site, w: Window, need: number, lot: ( k: number ) => number ) => onWindow( s, w, need, ( older ) => {

		const [ a0, a1, b0, b1 ] = w.o, mid = ( a0 + a1 ) / 2, wide = 0.84, high = 0.62, spots: Array<readonly [ number, number ]> = [ [ mid + ( a1 - a0 > 1.3 ? ( lot( 31 ) - 0.5 ) * ( a1 - a0 - 0.9 ) : 0 ), b0 - high - 0.12 ], [ a1 + 0.14 + wide / 2, b0 + 0.1 + lot( 32 ) * 0.5 ], [ a0 - 0.14 - wide / 2, b0 + 0.1 + lot( 32 ) * 0.5 ], [ mid, b1 + 0.18 ] ];
		if ( lot( 33 ) < 0.35 ) spots.push( spots.shift()! );
		for ( const [ a, b ] of spots ) {

			const o: Oblong = [ a - wide / 2 - 0.03, a + wide / 2 + 0.03, b - 0.05, b + high + 0.03 ], solid = free( s, o, 0.42 );
			if ( ! solid ) continue;
			take( s, o, 0.42, solid );
			const at = on( s, a, b ), right = s.taken.filter( ( t ) => t.o[ 2 ] < b && t.o[ 3 ] > b ).length % 2 ? 1 : - 1, fed = [ right, - right ].reduce<Led | null>( ( l, e ) => l ?? lead( FEEDS.cooler, on( s, a + e * ( wide / 2 + 0.1 ), b + 0.12 ), { as: 'lead', of: 'riser' } ), null );
			put( 'cooler', at, s.along, [ wide, high, 0.38 ], older, lot( 34 ) );
			say( 'cooler', need, at, 2, fed ? 'riser' : 'its own window' );
			return;

		}

	} );

	// ---- bars before a window, and what is kept in them
	const caged = ( s: Site, w: Window, need: number, lot: ( k: number ) => number ) => onWindow( s, w, need, ( older ) => {

		const [ a0, a1, b0, b1 ] = w.o, deep = 0.38 + 0.3 * lot( 41 ), o: Oblong = [ Math.max( 0.03, a0 - 0.08 ), Math.min( s.long - 0.03, a1 + 0.08 ), b0 - 0.1 - 0.35 * Math.floor( 2 * lot( 42 ) ), b1 + 0.1 ], solid = free( s, o, deep, w );
		if ( ! solid ) return;
		take( s, o, deep, solid );
		const p = ( a: number, c: number, b = o[ 2 ] ) => on( s, a, b, c ), high = o[ 3 ] - o[ 2 ];
		out.bones.rails.push( { as: 'rail', line: [ p( o[ 0 ], 0.01 ), p( o[ 0 ], deep ), p( o[ 1 ], deep ), p( o[ 1 ], 0.01 ) ], high, of: 'cage' } );
		for ( const c of [ 0.3, 0.6, 0.9 ] ) bar( 'cage', p( o[ 0 ], c * deep ), p( o[ 1 ], c * deep ), 0.012 );
		sheeted( out, 'sheet', on( s, o[ 0 ] - 0.05, o[ 3 ] + 0.12, 0 ), on( s, o[ 1 ] + 0.05, o[ 3 ] + 0.12, 0 ), plus( plus( [ 0, 0, 0 ], s.out, deep + 0.12 ), Y, - 0.1 ), older, lot( 43 ) );
		for ( let k = 0, n = Math.floor( ( o[ 1 ] - o[ 0 ] ) / 0.42 ); k < n; k ++ ) if ( lot( 44 + k ) < 0.75 ) { const kind = [ 'pot', 'pot', 'carton', 'pot', 'bucket' ][ Math.floor( 5 * lot( 54 + k ) ) ], size = 0.2 + 0.12 * lot( 64 + k ); put( kind, p( o[ 0 ] + ( k + 0.5 ) * ( o[ 1 ] - o[ 0 ] ) / n, deep * 0.52, o[ 2 ] + 0.012 ), s.along, [ size, size, size ], older, lot( 74 + k ) ); }
		if ( lot( 84 ) < 0.45 ) put( 'wash', p( ( o[ 0 ] + o[ 1 ] ) / 2, deep * 0.7, o[ 3 ] - 0.75 ), s.along, [ 0.8 * ( o[ 1 ] - o[ 0 ] ), 0.62, 0.05 ], older, lot( 85 ) );
		say( 'cage', need, p( ( o[ 0 ] + o[ 1 ] ) / 2, 0 ), 4, null );

	} );

	// ---- a small roof over a window
	const roofed = ( s: Site, w: Window, need: number, lot: ( k: number ) => number ) => onWindow( s, w, need, ( older ) => {

		const [ a0, a1, , b1 ] = w.o, deep = 0.5 + 0.35 * lot( 91 ), o: Oblong = [ Math.max( 0.03, a0 - 0.15 ), Math.min( s.long - 0.03, a1 + 0.15 ), b1 + 0.02, b1 + 0.32 ], solid = free( s, o, deep );
		if ( ! solid ) return;
		take( s, o, deep, solid );
		sheeted( out, lot( 92 ) < 0.5 ? 'sheet' : 'canvas', on( s, o[ 0 ], b1 + 0.3 ), on( s, o[ 1 ], b1 + 0.3 ), plus( plus( [ 0, 0, 0 ], s.out, deep ), Y, - 0.24 ), older, lot( 93 ) );
		for ( const a of [ o[ 0 ] + 0.04, o[ 1 ] - 0.04 ] ) { bar( 'iron', on( s, a, b1 + 0.03 ), on( s, a, b1 + 0.05, deep - 0.03 ), 0.02 ); bar( 'iron', on( s, a, b1 + 0.27 ), on( s, a, b1 + 0.05, deep - 0.03 ), 0.02 ); }
		say( 'small roof', need, on( s, ( a0 + a1 ) / 2, b1 ), 4, null );

	} );

	// ---- washing on poles, held out from under the window
	const washed = ( s: Site, w: Window, need: number, lot: ( k: number ) => number ) => onWindow( s, w, need, ( older ) => {

		const [ a0, a1, b0 ] = w.o, deep = 0.95, b = b0 - 0.12, o: Oblong = [ a0, a1, b - 0.75, b + 0.05 ], solid = free( s, o, deep );
		if ( ! solid || a1 - a0 < 0.7 ) return;
		take( s, [ a0, a1, b - 0.06, b + 0.05 ], deep, solid );
		for ( const a of [ a0 + 0.06, a1 - 0.06 ] ) { bar( 'iron', on( s, a, b ), on( s, a, b + 0.03, deep ), 0.022 ); bar( 'iron', on( s, a, b - 0.32 ), on( s, a, b + 0.01, 0.4 ), 0.016 ); }
		for ( const c of [ 0.45, 0.68, 0.9 ] ) { out.bones.bars.push( { as: 'strut', from: on( s, a0 - 0.1, b + 0.045, c ), to: on( s, a1 + 0.1, b + 0.045, c ), high: 0.026, wide: 0.026, round: true, of: 'pole' } ); if ( lot( 101 + Math.round( 10 * c ) ) < 0.7 ) put( 'wash', on( s, ( a0 + a1 ) / 2, b - 0.62, c ), s.along, [ 0.88 * ( a1 - a0 ), 0.65, 0.04 ], older, lot( 104 + Math.round( 10 * c ) ) ); }
		say( 'washing', need, on( s, ( a0 + a1 ) / 2, b ), 2, null );

	} );

	// ---- a room on brackets before a window
	const roomed = ( s: Site, w: Window, need: number, lot: ( k: number ) => number ) => later( need, ( older ) => {

		const [ a0, a1, b0, b1 ] = w.o, whole = lot( 111 ) < 0.62 && w.storey > 2.4, foot = whole ? b0 - w.sill + 0.02 : b0 - 0.35, high = whole ? Math.min( w.storey - 0.38, 2.55 ) : b1 - b0 + 0.62, wide = 0.25 + 0.95 * lot( 112 ), slant = 0.14 + 0.12 * lot( 113 ), was = instead( [ w ] );
		for ( const deep of [ 0.75 + 0.85 * lot( 114 ), 0.7 ] ) for ( const [ l, r ] of [ [ wide, wide ], [ wide, 0.18 ], [ 0.18, wide ], [ 0.18, 0.18 ] ] ) {

			const o: Oblong = [ Math.max( 0.03, a0 - l ), Math.min( s.long - 0.03, a1 + r ), foot - 0.1, foot + high + slant + 0.06 ], solid = free( s, o, deep + 0.05, w, was );
			if ( ! solid || o[ 1 ] - o[ 0 ] > 5.2 ) continue;
			was.gone();
			take( s, [ o[ 0 ], o[ 1 ], foot - 0.7 * deep, o[ 3 ] ], deep, solid );
			const kind = `added${ Math.floor( 5 * lot( 115 ) ) }`, y = s.at[ 1 ] + foot, box = walledRoom( [ flat( s, o[ 0 ], deep ), flat( s, o[ 1 ], deep ), flat( s, o[ 1 ], 0 ), flat( s, o[ 0 ], 0 ) ], y, high, slant, kind, whole ? 0.95 : 0.3, lot );
			out.bones = together( out.bones, box );
			bracketed( out, s, o[ 0 ], o[ 1 ], foot - 0.07, deep );
			sheeted( out, lot( 116 ) < 0.8 ? 'waved' : 'sheet', on( s, o[ 0 ] - 0.1, foot + high + slant + 0.02 ), on( s, o[ 1 ] + 0.1, foot + high + slant + 0.02 ), plus( plus( [ 0, 0, 0 ], s.out, deep + 0.16 ), Y, - slant * ( deep + 0.16 ) / deep ), older, lot( 117 ) );
			const fed = [ [ o[ 0 ] - 0.09, 0.5 ], [ o[ 1 ] + 0.09, 0.5 ], [ ( o[ 0 ] + o[ 1 ] ) / 2, - 0.75 * deep - 0.1 ] ].reduce<Led | null>( ( f, [ a, b ] ) => f ?? ( a > 0.05 && a < s.long - 0.05 && foot + b > 0 ? lead( FEEDS.room, on( s, a, foot + b ), { as: 'lead', of: 'riser' } ) : null ), null );
			say( 'room', need, on( s, ( o[ 0 ] + o[ 1 ] ) / 2, foot ), Math.max( 2, Math.round( ( o[ 1 ] - o[ 0 ] ) / 1.1 ) + 1 ), fed ? 'riser' : 'the room behind it' );
			// ( the room has a machine of its own by and by, under its window, and its own washing )
			if ( whole && lot( 118 ) < 0.6 ) later( need + 0.05 + 0.4 * lot( 119 ), ( since ) => { const a = o[ 0 ] + 0.55 + lot( 120 ) * Math.max( 0, o[ 1 ] - o[ 0 ] - 1.1 ), at = on( s, a, foot + 0.1, deep ), own2: Solid = { ring: [ flat( s, a - 0.44, deep + 0.4 ), flat( s, a + 0.44, deep + 0.4 ), flat( s, a + 0.44, deep + 0.03 ), flat( s, a - 0.44, deep + 0.03 ) ], low: at[ 1 ], top: at[ 1 ] + 0.62 }; if ( solids.some( ( q ) => meets( q, own2 ) ) ) return; solids.push( own2 ); put( 'cooler', at, s.along, [ 0.84, 0.62, 0.38 ], since, lot( 121 ) ); say( 'cooler', need, at, 2, 'the room' ); } );
			return;

		}

	} );

	// ---- a long room before two or three windows, on brackets over the street: the balcony that was shut, the kitchen that was wanted
	/** A room of sheet: its corners from the left of its front on, a wide window for every one behind it; its front is a wall people hang things on in their turn. */
	const built = ( s: Site, [ a0, a1 ]: readonly [ number, number ], [ c0, c1 ]: readonly [ number, number ], foot: number, high: number, slant: number, back: boolean, need: number, lot: ( k: number ) => number ): void => {

		const wide = a1 - a0, n = Math.max( 1, Math.round( wide / 1.75 ) ), sill = lot( 21 ) < 0.45 ? 0.3 : 0.9, head = high - 0.22, y = s.at[ 1 ] + foot, one = wide / n, opens = Array.from( { length: n }, ( _, k ) => ( { at: ( k + 0.5 ) * one, wide: one - 0.26, foot: sill, head, across: [ 1, 1 ], up: sill < 0.5 ? [ 0.6, 1.2 ] : [ 1 ], as: sill < 0.5 ? [ [ 'panel', 'panel' ], [ 'slide', 'fixed' ] ] as const : [ k % 2 ? [ 'fixed', 'slide' ] : [ 'slide', 'fixed' ] ] as const, back: 0.02, of: 'added' } ) );
		out.bones = together( out.bones, walledRoom( [ flat( s, a0, c0 ), flat( s, a1, c0 ), flat( s, a1, c1 ), flat( s, a0, c1 ) ], y, high, slant, `added${ Math.floor( 5 * lot( 22 ) ) }`, sill, lot, back, opens ) );
		sheeted( out, lot( 23 ) < 0.8 ? 'waved' : 'sheet', on( s, a0 - 0.08, foot + high + slant + 0.02, c1 ), on( s, a1 + 0.08, foot + high + slant + 0.02, c1 ), plus( plus( [ 0, 0, 0 ], s.out, c0 - c1 + 0.16 ), Y, - slant * ( c0 - c1 + 0.16 ) / ( c0 - c1 ) ), much - need, lot( 24 ) );
		const front: Site = { at: on( s, a0, foot, c0 ), along: s.along, out: s.out, long: wide, high: high + slant, taken: [], key: '', windows: opens.map( ( o ) => ( { o: [ o.at - o.wide / 2, o.at + o.wide / 2, sill, head ], sill, storey: high, door: false } ) ) };
		front.windows.forEach( ( w, k ) => dressed( front, w, ( j ) => lot( 1000 + 100 * k + j ), need, 0 ) );

	};
	const lengthened = ( s: Site, all: readonly Window[], need: number, lot: ( k: number ) => number ) => later( need, () => {

		// ( over all of them, or over as many as there is room for )
		for ( const group of [ all, all.slice( 1 ), all.slice( 0, - 1 ) ] ) if ( group.length && fits( group ) ) return;
		function fits( group: readonly Window[] ): boolean {

			const [ first, last ] = [ group[ 0 ], group[ group.length - 1 ] ], storey = Math.min( ...group.map( ( w ) => w.storey ) ), foot = Math.max( ...group.map( ( w ) => w.o[ 2 ] - w.sill ) ) + 0.02, slant = 0.1 + 0.08 * lot( 1 ), high = Math.min( storey - 0.3 - slant, 2.6 ), was = instead( group );
			if ( high < 2 ) return false;
			for ( const deep of [ 1 + 0.75 * lot( 2 ), 0.85 ] ) for ( const [ l, r ] of [ [ 0.2 + 0.6 * lot( 3 ), 0.2 + 0.6 * lot( 4 ) ], [ 0.15, 0.15 ] ] ) {

				const o: Oblong = [ Math.max( 0.03, first.o[ 0 ] - l ), Math.min( s.long - 0.03, last.o[ 1 ] + r ), foot - 0.1, foot + high + slant + 0.06 ], solid = free( s, o, deep + 0.05, group, was );
				if ( ! solid ) continue;
				was.gone();
				take( s, [ o[ 0 ], o[ 1 ], foot - 0.7 * deep, o[ 3 ] ], deep, solid );
				built( s, [ o[ 0 ], o[ 1 ] ], [ deep, 0 ], foot, high, slant, false, need, lot );
				bracketed( out, s, o[ 0 ], o[ 1 ], foot - 0.07, deep );
				const fed = [ o[ 0 ] - 0.09, o[ 1 ] + 0.09 ].reduce<Led | null>( ( f, a ) => f ?? ( a > 0.05 && a < s.long - 0.05 ? lead( FEEDS.room, on( s, a, foot + 0.5 ), { as: 'lead', of: 'riser' } ) : null ), null );
				say( 'long room', need, on( s, ( o[ 0 ] + o[ 1 ] ) / 2, foot ), Math.max( 2, Math.round( ( o[ 1 ] - o[ 0 ] ) / 1.15 ) + 1 ), fed ? 'riser' : 'the rooms behind it' );
				return true;

			}
			return false;

		}

	} );

	// ---- a balcony is shut: panes on its rail up to the floor above, sheet before the rail, a small roof if there is no floor above
	for ( const { line, high } of house.rails ) {

		const n = line.length, y = line[ 0 ][ 1 ], lot = ( k: number ) => lotOf( seed, 77, line[ 0 ][ 0 ], y, line[ 0 ][ 2 ], k );
		if ( n < 3 || n > 5 || high > 1.4 || y < street + 2.4 || chosen && ! chosen( [ 0, 0, 1 ], line[ 1 ] ) || lot( 1 ) > 0.75 * rooms ) continue;
		const middle = plus( line[ 0 ], less( line[ n - 1 ], line[ 0 ] ), 0.5 ), over = house.floors.filter( ( f ) => f.top > y + 1.5 && f.top < y + 4.5 && within( f, ( line[ 1 ][ 0 ] + middle[ 0 ] ) / 2, ( line[ 1 ][ 2 ] + middle[ 2 ] ) / 2 ) > 0 ).map( ( f ) => f.top - f.thick - y ), head = Math.min( 2.5, ...over );
		later( 0.24 + 0.6 * lot( 2 ), ( older ) => {

			line.slice( 1 ).forEach( ( q, k ) => {

				const p = line[ k ], d = less( q, p ), l = Math.hypot( ...d ), out3: Vec = [ - d[ 2 ] / l, 0, d[ 0 ] / l ], away = dot( out3, less( plus( p, d, 0.5 ), middle ) ) >= 0, [ a, b, o ] = away ? [ p, q, out3 ] : [ q, p, plus( [ 0, 0, 0 ], out3, - 1 ) ], m = Math.max( 1, Math.round( l / 0.75 ) );
				if ( l < 0.35 ) return;
				out.bones.fronts.push( gridded( plus( a, o, 0.03 ), plus( b, o, 0.03 ), o, Array.from( { length: m + 1 }, ( _, j ) => l * j / m ), [ 0, Math.min( high, 1.05 ), head - 0.02 ], ( j, row ) => row ? j % 2 ? 'slide' : 'fixed' : 'panel', 'added' ) );

			} );
			if ( ! over.length || head > 2.4 ) { const [ a, b ] = [ line[ 1 ], line[ n - 2 ] ], w = less( b, a ), fall = less( line[ 1 ], line[ 0 ] ); if ( Math.hypot( ...w ) > 0.5 ) sheeted( out, 'waved', plus( plus( line[ 0 ], Y, head + 0.1 ), w, 0 ), plus( plus( line[ 0 ], Y, head + 0.1 ), w, 1 ), plus( plus( fall, fall, 0.12 ), Y, - 0.12 ), older, lot( 3 ) ); }
			say( 'shut balcony', 0, line[ 1 ], 3, 'the rooms behind it' );

		} );

	}

	// ---- whole storeys on the roof, along the wall below: rooms of sheet on beams from the parapet to posts on the roof, a little out over the street, and others on those
	const raised = ( f: Floor, s: Site, lot: ( ...k: number[] ) => number ): Solid | null => {

		const y = f.top, crown = Math.max( y, s.at[ 1 ] + s.high, ...net.filter( ( q ) => q.of === 'parapet' && Math.abs( dot( less( q.at, s.at ), s.out ) ) < 0.1 && dot( q.along, s.along ) > 0.99 && Math.abs( q.at[ 1 ] - y ) < 0.4 ).map( ( q ) => q.at[ 1 ] + q.high ) ), foot = crown + 0.12 - s.at[ 1 ], inside = on( s, s.long / 2, 0, - 0.6 );
		if ( s.long < 4 || crown > y + 1.8 || s.at[ 1 ] + s.high < y - 0.5 || within( f, inside[ 0 ], inside[ 2 ] ) < 0.1 ) return null;
		const [ x0, x1, z0, z1 ] = boundsOf( f ), room = Math.abs( s.out[ 0 ] ) > 0.5 ? x1 - x0 : z1 - z0, deep = Math.min( 4.6, 0.62 * room );
		for ( let a = 0.1, k = 0; a < s.long - 2; k ++ ) {

			const rest = s.long - 0.1 - a, wide = rest < 5 ? rest : 2.7 + Math.min( rest - 5, 2.2 ) * lot( k, 1 ), from = a, need = 0.46 + 0.26 * lot( k, 2 );
			a += wide;
			const up = ( level: number, low: number, need2: number, l: ( j: number ) => number ): void => later( need2, () => {

				const out2 = level && l( 3 ) < 0.45 ? - 0.9 - 0.6 * l( 4 ) : 0.25 + 0.5 * l( 4 ), far = level ? out2 - deep + 1.2 : - deep, high = 2.2 + 0.4 * l( 5 ), slant = 0.12 + 0.15 * l( 6 ), solid: Solid = { ring: [ flat( s, from + 0.01, out2 ), flat( s, from + wide - 0.01, out2 ), flat( s, from + wide - 0.01, far ), flat( s, from + 0.01, far ) ], low: s.at[ 1 ] + low + 0.02, top: s.at[ 1 ] + low + high + slant + 0.1 }, was = ( hangs.get( f ) ?? [] ).filter( ( h ) => [ ...h.solids ].some( ( q ) => meets( q as Solid, solid ) ) ), gone = new Set( was.flatMap( ( h ) => [ ...h.solids ] ) );
				if ( solids.some( ( q ) => ! gone.has( q ) && meets( q, solid, 0.05 ) ) ) return;
				was.forEach( ( h ) => h.gone() );
				solids.push( solid );
				built( s, [ from + 0.01, from + wide - 0.01 ], [ out2, far ], low, high, slant, true, need2, ( j ) => l( 20 + j ) );
				for ( let j = 0, n = Math.max( 2, Math.round( wide / 1.3 ) + 1 ); j < n; j ++ ) { const b = from + 0.1 + ( wide - 0.2 ) * j / ( n - 1 ); bar( 'bracket', on( s, b, low - 0.07, far ), on( s, b, low - 0.07, out2 - 0.03 ), 0.1, 0.06 ); if ( ! level ) bar( 'stand', [ on( s, b, 0, far + 0.05 )[ 0 ], y, on( s, b, 0, far + 0.05 )[ 2 ] ], on( s, b, low - 0.12, far + 0.05 ), 0.07 ); if ( ! level && out2 > 0.45 ) bar( 'bracket', on( s, b, low - 0.75, 0.02 ), on( s, b, low - 0.1, out2 - 0.08 ), 0.05 ); }
				const p = on( s, from + wide / 2, 0, far - 0.2 ), fed = level ? null : lead( FEEDS.room, [ p[ 0 ], y, p[ 2 ] ], { as: 'lead', of: 'riser' } );
				say( 'storey on the roof', need2, on( s, from + wide / 2, low ), 4, fed ? 'riser' : level ? 'the storey under it' : 'the house below' );
				if ( ! level && l( 7 ) < 0.7 ) up( 1, low + high + slant + 0.16, Math.max( need2 + 0.02, 0.72 + 0.26 * l( 8 ) ), ( j ) => l( 5000 + j ) );

			} );
			up( 0, foot, need, ( j ) => lot( k, 10 + j ) );

		}
		return { ring: [ flat( s, 0, 0 ), flat( s, s.long, 0 ), flat( s, s.long, - deep - 0.5 ), flat( s, 0, - deep - 0.5 ) ], low: y, top: y + 9 };

	};

	// ---- a sheet that shines, stretched before a wall and round the corners it comes to
	const shining = new Set<Site>();
	const shone = ( first: number, need: number, lot: ( k: number ) => number ) => later( need, ( older ) => {

		const chain = [ sites[ first ] ], off = 0.32;
		for ( ;; ) { const s = chain[ chain.length - 1 ], end = on( s, s.long, 0 ), next = sites.find( ( q ) => ! chain.includes( q ) && Math.hypot( ...less( q.at, end ) ) < 0.1 && dot( q.out, s.along ) > 0.05 ); if ( ! next ) break; chain.push( next ); }
		// ( one to a row of walls is enough )
		if ( chain.some( ( s ) => shining.has( s ) ) ) return;
		const starts = after0( chain.map( ( s ) => s.long ) ), all = starts[ chain.length ], corner = chain.length > 1 ? starts[ 1 ] : all / 2, bent = chain.some( ( s ) => s.long < 1.5 ) && chain.length > 3;
		if ( all < 3 ) return;
		for ( const size of [ 1, 0.7, 0.5 ] ) for ( let k = 0; k < 7; k ++ ) {

			const long = Math.min( all - 0.5, size * ( bent ? 9 + 6 * lot( 1 ) : 4 + 7 * lot( 1 ) ) ), high = size * ( 2.4 + 3.4 * lot( 2 ) ), a = Math.max( 0.25, Math.min( all - long - 0.25, corner - long * ( 0.3 + 0.3 * lot( 3 ) ) ) ), foot = street + low + 0.3 + k * 0.8 - chain[ 0 ].at[ 1 ], line: Vec[] = [];
			// ( it turns with the wall, a hand's breadth further out at a corner than along a side )
			chain.forEach( ( s, i ) => { const [ from, to ] = [ Math.max( a, starts[ i ] ) - starts[ i ], Math.min( a + long, starts[ i + 1 ] ) - starts[ i ] ]; if ( to - from < 0.01 ) return; if ( ! line.length ) line.push( on( s, from, foot, off ) ); const next = chain[ i + 1 ], end = on( s, to, foot ); if ( to > s.long - 1e-6 && next && a + long > starts[ i + 1 ] + 0.01 ) line.push( plus( end, plus( s.out, next.out ), off / ( 1 + dot( s.out, next.out ) ) ) ); else line.push( plus( end, s.out, off ) ); } );
			const stands = line.slice( 1 ).map( ( q, i ): Solid => ( { ring: strip( line[ i ], q, 0.1 ), low: q[ 1 ], top: q[ 1 ] + high } ) );
			if ( foot + high > Math.min( ...chain.map( ( s ) => s.high ) ) - 0.1 || line.length < 2 || stands.some( ( v ) => solids.some( ( q ) => meets( q, v ) ) ) ) continue;
			solids.push( ...stands );
			chain.forEach( ( s ) => shining.add( s ) );
			chain.forEach( ( s, i ) => { const o: Oblong = [ Math.max( - 0.1, a - starts[ i ] ), Math.min( s.long + 0.1, a + long - starts[ i ] ), foot - 0.05, foot + high + 0.05 ]; if ( o[ 1 ] > o[ 0 ] ) s.taken.push( { o, deep: 0.4 } ); } );
			out.shown.push( { line, high, picture: Math.floor( 1000 * lot( 4 ) ), seed: Math.floor( 1e6 * lot( 5 ) ), older } );
			let arms = 0;
			chain.forEach( ( s, i ) => { const [ from, to ] = [ Math.max( a, starts[ i ] ) - starts[ i ], Math.min( a + long, starts[ i + 1 ] ) - starts[ i ] ]; for ( let u = from + 0.15; u < to - 0.1; u += 1.6 ) for ( const b of [ foot + 0.06, foot + high / 2, foot + high - 0.06 ] ) { bar( 'signarm', on( s, u, b ), on( s, u, b, off - 0.03 ), 0.045, 0.045 ); arms ++; } } );
			for ( const b of [ 0.06, high - 0.06 ] ) line.slice( 1 ).forEach( ( q, i ) => bar( 'signarm', plus( line[ i ], Y, b ), plus( q, Y, b ), 0.05, 0.03 ) );
			const fed = lead( FEEDS.wires, on( chain[ 0 ], Math.max( 0.1, a - 0.15 ), Math.max( 0.3, foot - 0.2 ) ), { as: 'lead', of: 'riser' } );
			say( 'sheet that shines', need, line[ 0 ], arms, fed ? 'riser' : 'the shops behind it' );
			return;

		}

	} );

	// ---- a hatch beside a window, with a shelf before it: what comes by air is set down there
	const landed = ( s: Site, w: Window, need: number, lot: ( k: number ) => number ) => later( need, ( older ) => {

		for ( const e of [ 1, - 1, 0 ] ) {

			const wide = 0.86, a = e ? e > 0 ? w.o[ 1 ] + 0.12 + wide / 2 : w.o[ 0 ] - 0.12 - wide / 2 : ( w.o[ 0 ] + w.o[ 1 ] ) / 2, b = w.o[ 2 ] - ( e ? 0.05 : 0.95 ), o: Oblong = [ a - wide / 2 - 0.02, a + wide / 2 + 0.02, b - 0.45, b + 0.86 ], solid = free( s, o, 0.85 );
			if ( ! solid ) continue;
			take( s, o, 0.85, solid );
			put( 'hatch', on( s, a, b ), s.along, [ wide, 0.8, 0.8 ], older, lot( 191 ) );
			if ( lot( 192 ) < 0.6 ) put( 'carton', on( s, a + 0.1 * ( lot( 193 ) - 0.5 ), b + 0.03, 0.42 ), s.along, [ 0.34, 0.26, 0.3 ], 0, lot( 194 ) );
			const fed = lead( FEEDS.light, on( s, a, b - 0.52 ), { as: 'lead', of: 'riser' } );
			say( 'hatch for what comes by air', need, on( s, a, b ), 4, fed ? 'riser' : 'the room behind it' );
			return;

		}

	} );

	// ---- the bundles that run up a wall, one beside the other as the years go by
	const risen = ( s: Site, a: number, k: number, need: number ) => later( need, () => {

		const [ kind, plan2 ] = BUNDLES[ k ], foot = Math.max( 0.12, street + 0.12 - s.at[ 1 ] ), l = lead( plan2, on( s, a, foot ), { as: 'edge', edge: 'up', of: s.key } );
		if ( l ) say( `${ kind } up the wall`, need, on( s, a, foot ), l.holds.length, 'the street' );

	} );

	// ---- signs over the street: its arms are let into the wall between the windows, the sign itself hangs before them
	const signed = ( s: Site, a0: number, need: number, lot: ( k: number ) => number ) => later( need, ( older ) => {

		const tall = lot( 131 ) < 0.6, grade = lot( 141 ), large = grade < 0.28, small = grade > 0.66, long = small ? 0.3 + 0.55 * lot( 135 ) : big * ( large ? tall ? 2.8 + 2.8 * lot( 135 ) : Math.max( 2, ( reach - 0.6 ) * ( 0.6 + 0.4 * lot( 135 ) ) ) : 1.2 + 1.3 * lot( 135 ) ), broad = Math.max( small ? 0.13 : 0.4 * Math.sqrt( big ), long * ( tall ? 0.2 + 0.14 * lot( 136 ) : 0.3 + 0.24 * lot( 136 ) ) );
		// ( a small plate hangs where one can read it from the pavement, a large one as high as the third floor, hardly one higher )
		const least = small ? Math.min( low, Math.max( 2.15, low - 1.1 ) ) : low, top = Math.min( s.high - 0.2, street + least + ( small ? 1.6 : lot( 142 ) < 0.06 ? 16 : large ? 8.6 : 6 ) * Math.max( 0.6, big ) - s.at[ 1 ] ), thin = small ? 0.06 : 0.2 * Math.sqrt( big ), inset = Math.min( 0.08, 0.2 * ( tall ? long : broad ) );
		// ( as large as was meant if there is room, else smaller; as high as was meant, else where there is room )
		for ( const size of [ 1, 0.7, 0.5 ] ) for ( let k = 0; k < 14; k ++ ) {

			const high = size * ( tall ? long : broad ), wide = Math.min( reach - 0.35, size * ( tall ? broad : long ) ), a = a0 + ( k % 7 - 3 ) * 0.27, b = street + least - s.at[ 1 ] + ( top - high - street - least + s.at[ 1 ] ) * ( ( lot( 134 ) ** 1.5 + k * 0.381 ) % 1 ), off = small ? 0.12 : 0.35 + lot( 137 ) * Math.max( 0, Math.min( reach - wide - 0.35, 0.9 ) ), deep = off + wide;
			if ( b < street + least - s.at[ 1 ] - 0.01 || b + high > s.high - 0.1 || a < 0.1 || a > s.long - 0.1 ) continue;
			const arms = [ b + inset, b + high - inset ], solid: Solid = { ring: [ flat( s, a - thin * 0.7, deep ), flat( s, a + thin * 0.7, deep ), flat( s, a + thin * 0.7, 0.05 ), flat( s, a - thin * 0.7, 0.05 ) ], low: s.at[ 1 ] + b - 0.08, top: s.at[ 1 ] + b + high + 0.1 };
			if ( arms.some( ( y ) => { const o: Oblong = [ a - 0.07, a + 0.07, y - 0.07, y + 0.07 ]; return s.windows.some( ( w ) => over( o, w.o ) ) || s.taken.some( ( t ) => over( o, t.o ) ); } ) || solids.some( ( q ) => meets( q, solid, 0.01 ) ) ) continue;
			for ( const y of arms ) s.taken.push( { o: [ a - 0.08, a + 0.08, y - 0.08, y + 0.08 ], deep } );
			solids.push( solid );
			const at = on( s, a, b, off + wide / 2 ), as = lot( 138 );
			// ( it is read on both sides; its face looks along the wall )
			out.signs.push( { at, along: s.out, up: Y, wide, high, deep: thin, as: small ? as < 0.6 ? 'box' : 'board' : as < 0.42 * lit ? 'tubes' : as < 0.93 ? 'box' : 'board', faces: 2, text: Math.floor( texts * lot( 139 ) ), seed: Math.floor( 1e6 * lot( 140 ) ), older, down: high > 1.25 * wide } );
			for ( const y of arms ) bar( 'signarm', on( s, a, y ), on( s, a, y, small ? deep - 0.03 : deep - 0.05 ), small ? 0.02 : 0.05 * Math.sqrt( big ), small ? 0.02 : 0.04 * Math.sqrt( big ) );
			if ( deep > 1.3 ) for ( const e of [ - 1, 1 ] ) { const q = Math.max( 0.05, Math.min( s.long - 0.05, a + e * 0.8 ) ); out.slung.push( { of: 'stay', from: on( s, q, Math.min( s.high - 0.1, b + high + 0.6 ) ), to: on( s, a, b + high, deep - 0.3 ), sag: 0, radius: 0.005 } ); }
			const fed = lead( FEEDS.light, on( s, Math.min( s.long - 0.1, a + 0.2 ), b + high - 0.25 ), { as: 'lead', of: 'riser' } );
			say( small ? 'plate by the wall' : 'sign over the street', need, at, deep > 1.3 ? 4 : 2, fed ? 'riser' : 'the shop' );
			return;

		}

	} );

	// ---- over a shop: a sheet that lets down, a box of light, goods before it
	const shopped = ( s: Site, w: Window, lot: ( k: number ) => number ) => {

		const [ a0, a1, , b1 ] = w.o, mid = ( a0 + a1 ) / 2, wide = a1 - a0, beside = s.windows.filter( ( q ) => q !== w && q.o[ 2 ] < 1.5 ), left = Math.max( 0.06, a0 - 0.7, ...beside.filter( ( q ) => q.o[ 1 ] <= a0 ).map( ( q ) => ( q.o[ 1 ] + a0 ) / 2 + 0.03 ) ), right = Math.min( s.long - 0.06, a1 + 0.7, ...beside.filter( ( q ) => q.o[ 0 ] >= a1 ).map( ( q ) => ( q.o[ 0 ] + a1 ) / 2 - 0.03 ) ), shop = wide > 1.2 && w.door;
		if ( signs && shop ) later( 0.04 + 0.5 * lot( 151 ), ( older ) => {

			for ( const part of [ 1, 0.72, 0.5 ] ) {

				const high = part * ( 0.55 + 0.35 * lot( 152 ) ) * Math.sqrt( Math.max( 0.5, big ) ), half = Math.min( wide / 2 + 0.03, ( 0.9 + 0.9 * lot( 150 ) ) * Math.min( 3, 1 + wide / 5 ) ), o: Oblong = [ mid - half - 0.02, mid + half + 0.02, b1 + 0.03, b1 + 0.05 + high ], solid = free( s, o, 0.3 );
				if ( ! solid ) continue;
				take( s, o, 0.3, solid );
				const at = on( s, mid, b1 + 0.04, 0.14 );
				out.signs.push( { at, along: s.along, up: Y, wide: 2 * half, high, deep: 0.2, as: lot( 153 ) < 0.75 ? 'box' : 'tubes', faces: 1, text: Math.floor( texts * lot( 154 ) ), seed: Math.floor( 1e6 * lot( 155 ) ), older, down: false } );
				say( 'name of a shop', 0, at, 2, 'the shop' );
				return;

			}

		} );
		later( 0.1 + 0.6 * lot( 156 ), ( older ) => {

			const deep = Math.min( 0.6 * reach, shop ? 1.1 + 0.9 * lot( 157 ) : 0.7 + 0.5 * lot( 157 ) ), b = b1 - 0.02 + ( shop ? 0 : 0.12 ), solid: Solid = { ring: [ flat( s, left, deep ), flat( s, right, deep ), flat( s, right, 0.32 ), flat( s, left, 0.32 ) ], low: s.at[ 1 ] + b - 0.3, top: s.at[ 1 ] + b };
			if ( solids.some( ( q ) => meets( q, solid ) ) ) return;
			solids.push( solid );
			sheeted( out, lot( 159 ) < 0.75 ? 'canvas' : 'waved', on( s, left, b, 0.02 ), on( s, right, b, 0.02 ), plus( plus( [ 0, 0, 0 ], s.out, deep ), Y, - 0.32 ), older, lot( 158 ) );
			for ( const a of [ left + 0.05, right - 0.05 ] ) bar( 'iron', on( s, a, Math.max( 0.1, b - 0.75 ), 0.02 ), on( s, a, b - 0.32, deep - 0.05 ), 0.022 );
			say( 'awning', 0, on( s, mid, b ), 4, null );

		} );
		if ( shop ) for ( let k = 0; k < 3; k ++ ) later( 0.08 + 0.85 * lot( 161 + k ), ( older ) => {

			const kind = [ 'crates', 'crates', 'stool', 'gas', 'bin', 'shelf', 'carton' ][ Math.floor( 7 * lot( 165 + k ) ) ], size: readonly [ number, number, number ] = kind === 'crates' ? [ 0.6, 0.35 + 0.7 * lot( 169 + k ), 0.42 ] : kind === 'shelf' ? [ 1.3, 0.85, 0.6 ] : kind === 'stool' ? [ 0.3, 0.44, 0.3 ] : kind === 'gas' ? [ 0.32, 0.7, 0.32 ] : kind === 'bin' ? [ 0.5, 0.95, 0.55 ] : [ 0.4, 0.36, 0.34 ], a = a0 + size[ 0 ] / 2 + ( wide - size[ 0 ] ) * lot( 173 + k ), c = 0.35 + size[ 2 ] / 2 + 0.25 * lot( 177 + k ), solid: Solid = { ring: [ flat( s, a - size[ 0 ] / 2, c + size[ 2 ] / 2 ), flat( s, a + size[ 0 ] / 2, c + size[ 2 ] / 2 ), flat( s, a + size[ 0 ] / 2, c - size[ 2 ] / 2 ), flat( s, a - size[ 0 ] / 2, c - size[ 2 ] / 2 ) ], low: street + 0.01, top: street + size[ 1 ] };
			if ( w.o[ 2 ] + s.at[ 1 ] > street + 0.5 || solids.some( ( q ) => meets( q, solid ) ) ) return;
			solids.push( solid );
			const at = on( s, a, street - s.at[ 1 ], c );
			put( kind, at, s.along, size, older, lot( 181 + k ) );
			say( 'goods', 0, at, 1, null );

		} );

	};

	/** What becomes of one window; `since`: when its wall was built, `eager`: how much people there want rooms. */
	function dressed( s: Site, w: Window, lot: ( k: number ) => number, since = 0, eager = rooms ): void {

		const fate = lot( 1 ), at = ( k: number ) => since + ( 1 - since ) * k, broad = w.o[ 1 ] - w.o[ 0 ];
		if ( broad < 0.45 || w.door && w.o[ 3 ] - w.o[ 2 ] > 2.8 ) return;
		if ( ! w.door || broad < 3.4 ) { if ( fate < 0.45 * eager ) roomed( s, w, at( 0.2 + 0.72 * lot( 2 ) ), lot ); else if ( w.door ) return; else if ( fate < 0.45 * eager + 0.3 * cages ) caged( s, w, at( 0.07 + 0.75 * lot( 2 ) ), lot ); else roofed( s, w, at( 0.05 + 0.75 * lot( 2 ) ), lot ); }
		if ( w.door ) return;
		if ( lot( 3 ) < 0.85 ) cooled( s, w, at( 0.05 + 0.9 * lot( 4 ) ), lot );
		if ( lot( 5 ) < 0.45 ) washed( s, w, at( 0.06 + 0.9 * lot( 6 ) ), lot );
		if ( lot( 11 ) < 0.16 * air ) landed( s, w, at( 0.2 + 0.6 * lot( 12 ) ), lot );
		if ( lot( 7 ) < 0.3 ) onWindow( s, w, at( 0.1 + 0.85 * lot( 8 ) ), ( older ) => { const a = lot( 9 ) < 0.5 ? w.o[ 0 ] - 0.3 : w.o[ 1 ] + 0.3, b = w.o[ 3 ] - 0.3, o: Oblong = [ a - 0.17, a + 0.17, b - 0.17, b + 0.17 ], solid = free( s, o, 0.25 ); if ( ! solid ) return; take( s, o, 0.25, solid ); put( 'fan', on( s, a, b - 0.15 ), s.along, [ 0.3, 0.3, 0.2 ], older, lot( 10 ) ); say( 'fan', 0, on( s, a, b ), 4, 'the kitchen' ); } );

	}
	sites.forEach( ( s, i ) => {

		const near = ( ...k: number[] ) => lotOf( seed, i, s.at[ 0 ], s.at[ 2 ], ...k ), upper = s.high > 3 && s.long > 2, lotAt = ( w: Window, ...k: number[] ) => lotOf( seed, i, w.o[ 0 ], w.o[ 2 ], s.at[ 1 ], ...k ), high = ( w: Window ) => s.at[ 1 ] + w.o[ 2 ] - street;
		for ( const w of s.windows ) if ( high( w ) < 2.4 && ( w.door || high( w ) < 1.2 ) ) shopped( s, w, ( k ) => lotAt( w, k ) ); else dressed( s, w, ( k ) => lotAt( w, k ) );
		// ( windows of one storey side by side, two or three together )
		const rows = new Map<number, Window[]>();
		for ( const w of s.windows ) if ( ! w.door && high( w ) > 2.4 && w.o[ 1 ] - w.o[ 0 ] > 0.45 ) { const key = Math.round( 3 * ( w.o[ 2 ] - w.sill ) ); rows.set( key, [ ...rows.get( key ) ?? [], w ] ); }
		for ( const row of rows.values() ) { row.sort( ( a, b ) => a.o[ 0 ] - b.o[ 0 ] ); for ( let k = 0; k < row.length; ) { const w = row[ k ], n = lotAt( w, 701 ) < 0.5 ? 2 : 3, group = row.slice( k, k + n ).filter( ( q, j, all ) => all.slice( 1, j + 1 ).every( ( v, m ) => v.o[ 0 ] - all[ m ].o[ 1 ] < 2.6 ) && q.o[ 1 ] - w.o[ 0 ] < 7.5 ); if ( ( group.length > 1 || w.o[ 1 ] - w.o[ 0 ] > 2.4 ) && lotAt( w, 702 ) < 0.68 * rooms ) lengthened( s, group, 0.36 + 0.56 * lotAt( w, 703 ), ( j ) => lotAt( w, 710 + j ) ); k += group.length; } }
		if ( ! upper ) return;
		if ( near( 601 ) < shine ) shone( i, 0.3 * near( 602 ) / Math.max( 0.3, shine ), ( k ) => near( 610 + k ) );
		// ( a bundle for every six or seven metres, the first close by a corner; then more beside it )
		for ( let k = 0, n = Math.max( 1, Math.round( s.long / 6.5 ) ); k < n; k ++ ) {

			const a = Math.min( s.long - 0.3, 0.3 + k * ( s.long - 0.6 ) / Math.max( 1, n - ( n > 1 ? 1 : 0 ) ) ), lot = ( j: number ) => near( 200 + k, j ), first = 0.02 + 0.16 * lot( 1 );
			BUNDLES.forEach( ( _, j ) => { if ( j < 3 || lot( 9 ) < 0.4 ) risen( s, Math.max( 0.15, Math.min( s.long - 0.15, a + ( j - 1 ) * 0.3 ) ), j, first + j * ( 0.1 + 0.12 * lot( 2 + j ) ) ); } );

		}
		// ( and wires from one of these to the next, a few storeys apart )
		for ( let b = 2.8 + near( 301 ), k = 0; b < s.high - 0.4; b += 2.4 + 2.6 * near( 302, k ), k ++ ) later( 0.12 + 0.8 * near( 303, k ), () => { const l = lead( FEEDS.wires, on( s, 0.2, b ), { as: 'place', at: on( s, s.long - 0.2, b + 0.5 * ( near( 304, k ) - 0.5 ) ) } ); if ( l ) say( 'wires along the wall', 0, on( s, 0.2, b ), l.holds.length, 'riser' ); } );
		if ( signs ) for ( let k = 0, n = Math.round( s.long / 0.9 * signs ); k < n; k ++ ) signed( s, 0.25 + ( s.long - 0.5 ) * near( 400, k ), 0.05 + 0.9 * near( 401, k ), ( j ) => near( 402, k, j ) );
		// ( a wire to the house over the way )
		across.forEach( ( p, k ) => { const lot = ( j: number ) => near( 500, k, j ), a = s.long * ( 0.1 + 0.8 * lot( 1 ) ), b = p[ 1 ] + ( lot( 2 ) - 0.5 ) * 2 - s.at[ 1 ], q = on( s, a, b ), w = less( p, q ); if ( dot( w, s.out ) < 2 || b < 3 || b > s.high - 0.2 || Math.abs( dot( w, s.along ) ) > 1.2 * dot( w, s.out ) ) return; later( 0.05 + 0.9 * lot( 3 ), () => { const from = plus( q, s.out, 0.12 ); if ( s.windows.some( ( v ) => over( [ a - 0.05, a + 0.05, b - 0.05, b + 0.05 ], v.o ) ) || solids.some( ( v ) => meets( v, { ring: strip( from, plus( from, w, 0.4 ), 0.03 ), low: from[ 1 ] - 0.3, top: from[ 1 ] + 0.05 } ) ) ) return; for ( let j = 0, n = 1 + Math.floor( 3 * lot( 4 ) ); j < n; j ++ ) out.slung.push( { of: 'cable', from: plus( from, Y, - 0.05 * j ), to: plus( p, Y, - 0.05 * j ), sag: Math.hypot( ...w ) * ( 0.03 + 0.05 * lot( 5 + j ) ), radius: 0.007 + 0.006 * lot( 8 + j ) } ); say( 'wire over the street', 0, from, 2, 'riser' ); } ); } );

	} );

	// ---- the roof
	if ( roof ) roofs.forEach( ( f, i ) => roofOver( f, i ) );
	function roofOver( f: Floor, i: number ): void {

		const [ x0, x1, z0, z1 ] = boundsOf( f ), y = f.top, near = ( ...k: number[] ) => lotOf( seed, 700 + i, x0, z0, ...k ), size = ( x1 - x0 ) * ( z1 - z0 ), spared: Solid[] = [];
		let decks = 0;
		/** So much ground free on the roof, with a way left round it. */
		const place = ( x: number, z: number, wide: number, deep: number, high: number, foot = y, way = 0.12, heavy = false ): Solid | null => {

			const ring = ( by: number ): Corner[] => [ [ x - wide / 2 - by, z + deep / 2 + by ], [ x + wide / 2 + by, z + deep / 2 + by ], [ x + wide / 2 + by, z - deep / 2 - by ], [ x - wide / 2 - by, z - deep / 2 - by ] ], solid: Solid = { ring: ring( 0 ), low: foot + 0.02, top: foot + high };
			return ring( 0 ).every( ( [ a, b ] ) => within( f, a, b ) > 0.03 ) && ! solids.some( ( q ) => meets( q, { ...solid, ring: ring( way ) }, 0.01 ) ) && ! ( heavy && spared.some( ( q ) => meets( q, solid ) ) ) ? solid : null;

		}, loose = ( need: number, go: ( older: number ) => void ) => later( need, ( older ) => hung( f, null, () => go( older ) ) );
		if ( size > 26 && near( 5 ) < raise ) sites.forEach( ( s, k ) => { if ( near( 6, k ) < 0.85 ) { const solid = raised( f, s, ( ...j ) => near( 900 + k, ...j ) ); if ( solid ) spared.push( solid ); } } );
		const hold = ( s: Solid ) => { solids.push( s ); if ( s.low < y + 0.3 ) { const [ a, b, c, d ] = boundsOf( { corners: s.ring } ); leads.keep( [ ( a + b ) / 2, y, ( c + d ) / 2 ], [ ( a - b ) / 2, ( b - a ) / 2, ( c - d ) / 2, ( d - c ) / 2 ] ); } };
		if ( size < 6 ) { aerial( x0 + 0.5, z0 + 0.5, 0.2 + 0.6 * near( 1 ), ( k ) => near( 2, k ) ); return; }
		for ( let k = 0, n = Math.round( size / 11 * roof ); k < n; k ++ ) {

			const lot = ( j: number ) => near( 10 + k, j ), x = x0 + ( x1 - x0 ) * lot( 1 ), z = z0 + ( z1 - z0 ) * lot( 2 );
			if ( lot( 3 ) < 0.75 ) later( 0.28 + 0.62 * lot( 4 ), ( older ) => hut( x, z, y, older, lot, 0 ) );

		}
		for ( let k = 0, n = Math.max( 1, Math.round( size / 26 ) ); k < n; k ++ ) { const lot = ( j: number ) => near( 200 + k, j ); later( 0.05 + 0.8 * lot( 3 ), ( older ) => tank( x0 + 1 + ( x1 - x0 - 2 ) * lot( 1 ), z0 + 1 + ( z1 - z0 - 2 ) * lot( 2 ), older, lot ) ); }
		for ( let k = 0, n = Math.max( 2, Math.round( size / 16 ) ); k < n; k ++ ) { const lot = ( j: number ) => near( 400 + k, j ); aerial( x0 + 0.4 + ( x1 - x0 - 0.8 ) * lot( 1 ), z0 + 0.4 + ( z1 - z0 - 0.8 ) * lot( 2 ), 0.03 + 0.85 * lot( 3 ), lot ); }
		for ( let k = 0, n = Math.round( size / 14 ); k < n; k ++ ) { const lot = ( j: number ) => near( 600 + k, j ), turn = lot( 5 ) < 0.5; loose( 0.06 + 0.85 * lot( 3 ), ( older ) => { const wide = 1.2 + 1.6 * lot( 4 ), green = lot( 6 ) < 0.55, [ u, v ] = turn ? [ 0.5, wide ] : [ wide, 0.5 ], x = x0 + ( x1 - x0 ) * lot( 1 ), z = z0 + ( z1 - z0 ) * lot( 2 ), solid = place( x, z, u, v, green ? 0.9 : 1.9 ); if ( ! solid ) return; hold( solid ); const along: Vec = turn ? [ 0, 0, 1 ] : [ 1, 0, 0 ]; if ( green ) { put( 'planter', [ x, y, z ], along, [ wide, 0.32, 0.45 ], older, lot( 7 ) ); say( 'plants', 0, [ x, y, z ], 1, null ); return; } for ( const e of [ - 1, 1 ] ) bar( 'iron', plus( [ x, y, z ], along, e * wide / 2 ), plus( [ x, y + 1.85, z ], along, e * wide / 2 ), 0.035 ); out.slung.push( { of: 'line', from: plus( [ x, y + 1.8, z ], along, - wide / 2 ), to: plus( [ x, y + 1.8, z ], along, wide / 2 ), sag: 0.05, radius: 0.003 } ); put( 'wash', [ x, y + 0.75, z ], along, [ 0.85 * wide, 1, 0.05 ], older, lot( 8 ) ); say( 'washing', 0, [ x, y, z ], 2, null ); } ); }

		// ( a deck on legs, over the parapet, where what comes by air is set down; lamps round its edge, a wire up from the house )
		if ( size > 18 && near( 7 ) < air ) for ( let k = 0; k < 6; k ++ ) { const lot = ( j: number ) => near( 800 + k, j ); later( 0.16 + 0.3 * near( 8 ) + 0.001 * k, ( older ) => {

			const x = x0 + 1.6 + ( x1 - x0 - 3.2 ) * lot( 1 ), z = z0 + 1.6 + ( z1 - z0 - 3.2 ) * lot( 2 ), stand = 1.35 + 0.8 * lot( 3 ), wide = 2.4, solid = decks ? null : place( x, z, wide, wide, stand + 1.6, y, 0.12, true );
			if ( ! solid ) return;
			decks ++;
			hold( solid );
			for ( const [ u, v ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] ) { bar( 'stand', [ x + u, y, z + v ], [ x + u, y + stand - 0.1, z + v ], 0.08 ); bar( 'stand', [ x + u, y + 0.2, z + v ], [ x + ( u === v ? - u : u ), y + stand - 0.15, z + ( u === v ? v : - v ) ], 0.04 ); }
			put( 'deck', [ x, y + stand, z ], [ 1, 0, 0 ], [ wide, 0.12, wide ], older, lot( 4 ) );
			put( 'carrier', [ x + 0.1, y + stand + 0.12, z - 0.05 ], [ Math.cos( lot( 5 ) ), 0, Math.sin( lot( 5 ) ) ], [ 1.5, 0.95, 1.5 ], 0.1, lot( 6 ) );
			const fed = lead( FEEDS.wires, [ x + 1.15, y, z ], { as: 'lead', of: 'riser' } ) ?? lead( FEEDS.wires, [ x - 1.15, y, z ], { as: 'lead', of: 'riser' } );
			say( 'deck for what comes by air', 0, [ x, y, z ], 4, fed ? 'riser' : 'the house below' );

		} ); }
		function hut( x: number, z: number, foot: number, older: number, lot: ( j: number ) => number, level: number, most: readonly [ number, number ] = [ 9, 9 ] ): void {

			for ( const [ wide, deep ] of [ [ Math.min( most[ 0 ], 2.6 + 2.6 * lot( 5 ) ), Math.min( most[ 1 ], 2.4 + 1.6 * lot( 6 ) ) ], [ Math.min( most[ 0 ], 2.4 ), Math.min( most[ 1 ], 2.2 ) ] ] ) {

				// ( it leans on the parapet or on what stands there if that is near )
				const spots = [ [ x, z ], [ Math.max( x0 + wide / 2 + 0.06, Math.min( x1 - wide / 2 - 0.06, x ) ), z < ( z0 + z1 ) / 2 ? z0 + deep / 2 + 0.06 : z1 - deep / 2 - 0.06 ], [ x < ( x0 + x1 ) / 2 ? x0 + wide / 2 + 0.06 : x1 - wide / 2 - 0.06, Math.max( z0 + deep / 2 + 0.06, Math.min( z1 - deep / 2 - 0.06, z ) ) ] ].map( ( p ) => p as unknown as Corner ), high = 2.15 + 0.35 * lot( 7 ), slant = 0.15 + 0.2 * lot( 8 ), turn = lot( 9 ) < 0.5;
				for ( const [ px, pz ] of [ spots[ 1 ], spots[ 2 ], spots[ 0 ] ] ) {

					const solid = place( px, pz, wide, deep, high + slant + 0.1, foot, level ? 0 : 0.02, true );
					if ( ! solid ) continue;
					hold( solid );
					const ring: Corner[] = turn ? [ [ px + wide / 2, pz - deep / 2 ], [ px - wide / 2, pz - deep / 2 ], [ px - wide / 2, pz + deep / 2 ], [ px + wide / 2, pz + deep / 2 ] ] : [ [ px - wide / 2, pz + deep / 2 ], [ px + wide / 2, pz + deep / 2 ], [ px + wide / 2, pz - deep / 2 ], [ px - wide / 2, pz - deep / 2 ] ], away: Vec = [ 0, 0, turn ? - 1 : 1 ], a: Vec = [ ring[ 3 ][ 0 ], foot + high + slant + 0.02, ring[ 3 ][ 1 ] ], b: Vec = [ ring[ 2 ][ 0 ], foot + high + slant + 0.02, ring[ 2 ][ 1 ] ], side: Vec = [ turn ? - 1 : 1, 0, 0 ];
					out.bones = together( out.bones, walledRoom( ring, foot, high, slant, `added${ Math.floor( 5 * lot( 10 ) ) }`, 0.95, lot, true ) );
					sheeted( out, 'waved', plus( plus( a, side, - 0.12 ), away, - 0.1 ), plus( plus( b, side, 0.12 ), away, - 0.1 ), plus( plus( [ 0, 0, 0 ], away, deep + 0.3 ), Y, - slant * ( deep + 0.3 ) / deep ), older, lot( 11 ) );
					const at: Vec = [ px, foot, pz ], fed = level ? null : lead( FEEDS.tank, [ px + wide / 2 + 0.15, y, pz ], { as: 'lead', of: 'riser' } ) ?? lead( FEEDS.tank, [ px - wide / 2 - 0.15, y, pz ], { as: 'lead', of: 'riser' } );
					say( 'hut on the roof', 0, at, 4, fed ? 'riser' : 'the house below' );
					if ( ! level && lot( 12 ) < 0.45 ) later( 0.75 + 0.24 * lot( 13 ), ( since ) => hut( px, pz, foot + high + slant + 0.12, since, ( j ) => lot( j + 40 ), 1, [ wide, deep ] ) );
					return;

				}

			}

		}
		function tank( x: number, z: number, older: number, lot: ( j: number ) => number ): void {

			const r = 0.5 + 0.35 * lot( 4 ), high = 1.1 + 0.7 * lot( 5 ), stand = 0.5 + 2.2 * lot( 6 ) ** 2, solid = place( x, z, 2 * r, 2 * r, stand + high + 0.2, y, 0.12, true );
			// ( its water comes up by a pipe: where none can be led, no tank is any use )
			const feed = solid && ( lead( FEEDS.tank, [ x + r + 0.12, y, z ], { as: 'lead', of: 'riser' } ) ?? lead( FEEDS.tank, [ x - r - 0.12, y, z ], { as: 'lead', of: 'riser' } ) );
			if ( ! solid || ! feed ) return;
			hold( solid );
			const e = 0.72 * r;
			for ( const [ u, v ] of [ [ - e, - e ], [ e, - e ], [ e, e ], [ - e, e ] ] ) bar( 'stand', [ x + u, y, z + v ], [ x + u, y + stand, z + v ], 0.05 );
			for ( const [ a, b ] of [ [ [ - e, - e ], [ e, - e ] ], [ [ e, - e ], [ e, e ] ], [ [ e, e ], [ - e, e ] ], [ [ - e, e ], [ - e, - e ] ] ] ) { bar( 'stand', [ x + a[ 0 ], y + stand - 0.04, z + a[ 1 ] ], [ x + b[ 0 ], y + stand - 0.04, z + b[ 1 ] ], 0.06, 0.05 ); if ( stand > 1 ) bar( 'stand', [ x + a[ 0 ], y + 0.15, z + a[ 1 ] ], [ x + b[ 0 ], y + stand - 0.15, z + b[ 1 ] ], 0.035 ); }
			put( 'tank', [ x, y + stand, z ], [ 1, 0, 0 ], [ 2 * r, high, 2 * r ], older, lot( 7 ) );
			const p = feed.line[ 0 ];
			out.slung.push( { of: 'pipe', from: plus( p, Y, 0.04 ), to: [ p[ 0 ], y + stand + 0.2, p[ 2 ] ], sag: 0, radius: 0.02 } );
			say( 'tank', 0, [ x, y, z ], 4, 'riser' );

		}
		function aerial( x: number, z: number, need: number, lot: ( j: number ) => number ): void {

			loose( need, ( older ) => {

				const dish = lot( 4 ) < 0.25, high = dish ? 0.9 : 2 + 3 * lot( 5 ), solid = place( x, z, dish ? 0.8 : 0.12, dish ? 0.8 : 0.12, high, y, 0.05 );
				if ( ! solid ) return;
				hold( solid );
				put( dish ? 'dish' : 'aerial', [ x, y, z ], [ Math.cos( 6.28 * lot( 6 ) ), 0, Math.sin( 6.28 * lot( 6 ) ) ], [ dish ? 0.8 : 1.4, high, 0.8 ], older, lot( 7 ) );
				say( 'aerial', need, [ x, y, z ], dish ? 1 : 3, 'a wire down the stairs' );

			} );

		}

	}

	while ( queue.length ) { const { need, go } = queue.pop()!; go( Math.max( 0, Math.min( 1, much - need ) ) ); }
	return out;

}
const after0 = ( of: readonly number[] ): number[] => of.reduce( ( all, v ) => [ ...all, all[ all.length - 1 ] + v ], [ 0 ] ), middleOf = ( f: Floor ): Corner => { const [ a, b, c, d ] = boundsOf( f ); return [ ( a + b ) / 2, ( c + d ) / 2 ]; };

/** A sheet from an upper edge down along `fall`, as something that is put. */
export function sheeted( out: Grown, of: string, from: Vec, to: Vec, fall: Vec, older: number, lot: number ): void {

	const d = less( to, from ), wide = Math.hypot( ...d ), high = Math.hypot( ...fall );
	out.puts.push( { of, at: plus( plus( from, d, 0.5 ), fall ), along: plus( [ 0, 0, 0 ], d, 1 / wide ), up: plus( [ 0, 0, 0 ], fall, - 1 / high ), wide, high, deep: 0.02, seed: Math.floor( lot * 1e6 ), older } );

}
/** Four walls of sheet under a slanting roof, a window in front, one at a side; on a roof a door as well and a back. */
function walledRoom( ring: readonly Corner[], foot: number, high: number, slant: number, of: string, sill: number, lot: ( k: number ) => number, stands = false, opens?: readonly Opening[] ): Skeleton {

	const long = ( i: number ) => { const [ p, q ] = [ ring[ i ], ring[ ( i + 1 ) % 4 ] ]; return Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); }, w = long( 0 ), d = long( 1 ), head = Math.min( high - 0.18, sill + 1.15 ), n = Math.max( 1, Math.round( ( w - 0.4 ) / 0.8 ) ), door = stands && w > 2.2;
	const wide = door ? w - 1.35 : w - 0.3, front = [ ...door ? [ { at: 0.55, wide: 0.78, foot: 0.04, head: 1.95, as: 'door' as const, back: 0.02, of: 'added' } ] : [], { at: door ? 1.1 + wide / 2 : w / 2, wide, foot: sill, head, across: Array.from( { length: n }, () => 1 ), as: [ Array.from( { length: n }, ( _, k ) => k % 2 ? 'slide' : 'fixed' ) ], back: 0.02, of: 'added' } ], side = ( k: number ) => d > 0.9 && lot( k ) < 0.5 ? [ { at: d / 2, wide: Math.min( 0.75, d - 0.3 ), foot: sill, head, as: 'fixed', back: 0.02, of: 'added' } ] : [];
	const s = walledIn( ring, foot, high, 0.05, { none: stands ? [] : [ 2 ], of, open: [ opens ?? front, side( 21 ), stands && lot( 23 ) < 0.6 ? [ { at: w / 2, wide: 0.9, foot: sill, head, as: 'slide', back: 0.02, of: 'added' } ] : [], side( 22 ) ] } );
	// ( the walls at the sides go up to where the roof is highest )
	const steep = ( q: Wall ): Wall => { const k = ( p: Vec ) => { const [ a, b ] = [ ring[ 0 ], ring[ 3 ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return Math.max( 0, Math.min( 1, ( ( p[ 0 ] - a[ 0 ] ) * ( b[ 0 ] - a[ 0 ] ) + ( p[ 2 ] - a[ 1 ] ) * ( b[ 1 ] - a[ 1 ] ) ) / l / l ) ); }; return { ...q, head: [ [ 0, high + slant * k( q.from ) ], [ q.head[ q.head.length - 1 ][ 0 ], high + slant * k( q.to ) ] ] }; };
	return { ...s, walls: s.walls.map( steep ), floors: [ { as: 'floor', corners: [ ...ring ], holes: [], top: foot + 0.02, thick: 0.05, way: [ 1, 0, 0 ], of: 'added' } ] };

}
/** Three-cornered brackets under a floor that stands out: two at least, no more than a good metre apart, a beam along their ends. */
function bracketed( out: Grown, s: Site, a0: number, a1: number, b: number, deep: number ): void {

	const n = Math.max( 2, Math.round( ( a1 - a0 ) / 1.15 ) + 1 ), bar = ( from: Vec, to: Vec, high: number, wide: number ) => out.bones.bars.push( { as: 'strut', from, to, high, wide, of: 'bracket' } );
	for ( let k = 0; k < n; k ++ ) { const a = a0 + 0.1 + ( a1 - a0 - 0.2 ) * k / ( n - 1 ); bar( on( s, a, b ), on( s, a, b, deep ), 0.06, 0.05 ); bar( on( s, a, b - 0.62 * deep, 0.02 ), on( s, a, b - 0.04, deep * 0.85 ), 0.05, 0.05 ); }
	bar( on( s, a0, b - 0.055, deep - 0.05 ), on( s, a1, b - 0.055, deep - 0.05 ), 0.05, 0.05 );

}
