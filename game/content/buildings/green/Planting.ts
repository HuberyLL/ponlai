// The planting of a building, whatever age it is of: hand over its skeleton and two numbers, how much grows and how
// far it is left to itself, and get back what a gardener has put there ( troughs, beds on the roof and at its foot,
// wires before a blank wall ), what has crept over it, and every plant that stands in all that.
//
// The skeleton is only asked where its walls, floors, roofs and railings are, so a Roman house, a block of flats and a
// ruin are asked in the same way. Tended, things grow where somebody made room for them: along a balcony's edge, under
// a window, in beds with ways between them on a flat roof, up wires where a wall has no window. Left to itself a building
// is one steep hillside: what sows itself takes the ledges and the open heads of walls, ivy comes up from the ground,
// and a fig that began in a crack lets its roots down over everything. Between the two the beds are still there and
// nobody weeds them any more.
import type { PlantPut, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type SoilBed, type Corner, type Planting, type Skeleton, type Stead, type SteadFace, type CreptStrand, type Aging, boundsOf, clingingTo, creptOver, facesOfWalls, insetBy, livesIn, lotAt, nearestSteads, plantedOn, rootedOver, steadsOf, within, cladInLeaves } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { CHARACTERS, type Climate, character } from './Plants.ts';

/** What a gardener may add to a building that has no place for plants. */
export type Added = 'troughs' | 'sills' | 'roof' | 'foot' | 'wires' | 'ledges' | 'pots' | 'turf';
/** Wires stretched before a wall: its face, and how far before it they hang. */
export interface Wires { face: SteadFace; off: number }
export interface Green {
	/** how much grows, 0 to 1 */
	much: number;
	/** 0: tended; 1: left to itself */
	wild: number;
	seed?: number;
	/** where in the world it stands: only what lives there is planted and comes by itself */
	climate?: Climate;
	/** what the building itself has for plants */
	beds?: readonly SoilBed[];
	more?: readonly SteadFace[];
	/** what a gardener may add besides ( all of it but short grass along the ledges, which is for old stones that one goes to see ); nothing is added where all is left to itself */
	adds?: readonly Added[];
	/** where climbers are rooted, if not where they come by themselves */
	climbs?: readonly Vec[];
	/** trees that sit on the building and let their roots down: where, how large */
	stranglers?: ReadonlyArray<{ at: Vec; size: number; roots: number; /** which tree, if not a small fig */ of?: string; /** how thick its roots are at most, metres */ most?: number; /** its roots only: the tree itself stands there already */ rootsOnly?: boolean }>;
	/** only plants that are good for this ( the characters' `kinds` ) */
	kinds?: string;
	/** how many times as often one is chosen, by its name */
	likes?: Readonly<Record<string, number>>;
	step?: number;
	around?: number;
	earth?: number;
	base?: number;
	noon?: Vec;
	only?: ( at: Readonly<Vec>, out: Readonly<Vec>, of: string | undefined ) => boolean;
	/** nothing but the beds is asked */
	bare?: boolean;
	close?: number;
	drift?: number;
	layers?: Planting[ 'layers' ];
}
export interface Greenery { plants: PlantPut[]; beds: SoilBed[]; wires: Wires[]; strands: CreptStrand[]; steads: Stead[] }

const flat = ( a: Readonly<Vec>, b: Readonly<Vec> ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) || 1e-6; return { l, x: ( b[ 0 ] - a[ 0 ] ) / l, z: ( b[ 2 ] - a[ 2 ] ) / l }; };
/** An oblong from above along a line: from so far along it to so far, from so far beside it to so far ( to its left as one looks along it from above, z toward oneself: more than 0 ). */
const strip = ( a: Readonly<Vec>, x: number, z: number, from: number, to: number, near: number, far: number ): Corner[] => { const at = ( s: number, o: number ): Corner => [ a[ 0 ] + x * s + z * o, a[ 2 ] + z * s - x * o ]; return [ at( from, near ), at( to, near ), at( to, far ), at( from, far ) ]; };
const spread = ( a: number, b: number, each: number, gap: number ): Array<[ number, number ]> => { const n = Math.max( 1, Math.round( ( b - a + gap ) / ( each + gap ) ) ), w = ( b - a - ( n - 1 ) * gap ) / n; return Array.from( { length: n }, ( _, k ) => [ a + k * ( w + gap ), a + k * ( w + gap ) + w ] ); };

/** The openings of a building as they lie in the open: the middle of each, half its breadth, its foot and its head, the ways. */
interface Gap { at: Vec; half: number; foot: number; head: number; x: number; z: number; out: Vec }
export function gapsOf( house: Skeleton ): Gap[] {

	return [ ...house.walls.flatMap( ( w ) => { const { l, x, z } = flat( w.from, w.to ); return w.about || l < 0.1 ? [] : ( w.holes ?? [] ).map( ( h ): Gap => ( { at: [ w.from[ 0 ] + x * h.at + w.out[ 0 ] * w.thick / 2, w.from[ 1 ] + ( h.foot + h.head ) / 2, w.from[ 2 ] + z * h.at + w.out[ 2 ] * w.thick / 2 ], half: h.wide / 2, foot: w.from[ 1 ] + h.foot, head: w.from[ 1 ] + h.head, x, z, out: w.out } ) ); } ) ];

}

/** What a gardener would put on a building, so much of it. */
export function gardened( house: Skeleton, { much, seed = 1, base = 0, adds = [ 'troughs', 'sills', 'roof', 'foot', 'wires', 'ledges', 'pots' ] }: Pick<Green, 'much' | 'seed' | 'base' | 'adds'> ): { beds: SoilBed[]; wires: Wires[] } {

	const beds: SoilBed[] = [], wires: Wires[] = [], has = ( a: Added ) => adds.includes( a ), lot = ( p: Readonly<Vec>, k: number ) => lotAt( p, 700 + k + seed ), gaps = gapsOf( house ), floors = house.floors;
	/** Whether one stands on a floor there. */
	const floored = ( x: number, y: number, z: number ) => floors.some( ( f ) => Math.abs( f.top - y ) < 0.3 && within( f, x, z ) > 0.05 );
	if ( has( 'troughs' ) ) for ( const r of house.rails ) for ( let i = 1; i < r.line.length; i ++ ) {

		// ( within the railing, on the side where one stands )
		const [ a, b ] = [ r.line[ i - 1 ], r.line[ i ] ], { l, x, z } = flat( a, b );
		if ( l < 0.7 || Math.abs( a[ 1 ] - b[ 1 ] ) > 0.05 ) continue;
		const mid: Vec = [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ], left = floored( mid[ 0 ] + z * 0.4, mid[ 1 ], mid[ 2 ] - x * 0.4 ), right = floored( mid[ 0 ] - z * 0.4, mid[ 1 ], mid[ 2 ] + x * 0.4 );
		if ( left === right ) continue;
		const e = left ? 1 : - 1, deep = 0.32 + 0.1 * lot( mid, 1 );
		for ( const [ s, t ] of spread( 0.12, l - 0.12, 1.5, 0.12 ) ) { const at: Vec = [ a[ 0 ] + x * ( s + t ) / 2, a[ 1 ], a[ 2 ] + z * ( s + t ) / 2 ], need = lot( at, 2 ); if ( need < 0.25 + much ) beds.push( { of: 'trough', ring: strip( a, x, z, s, t, e * 0.07, e * ( 0.07 + deep ) ), foot: a[ 1 ] + 0.02, high: 0.38 + 0.12 * lot( mid, 3 ), soil: 0.38, rim: 0.03, kinds: 'herb shrub flower slim cover hangs', need: 0.8 * Math.max( 0, need - 0.25 ) } ); }

	}
	if ( has( 'sills' ) ) for ( const g of gaps ) if ( g.foot > base + 0.6 && g.head - g.foot > 0.6 && g.half > 0.25 && ! floored( g.at[ 0 ] + g.out[ 0 ] * 0.3, g.foot - 0.9, g.at[ 2 ] + g.out[ 2 ] * 0.3 ) ) {

		const need = lot( g.at, 4 ), a: Vec = [ g.at[ 0 ] - g.x * g.half, g.foot, g.at[ 2 ] - g.z * g.half ], e = g.z * g.out[ 0 ] - g.x * g.out[ 2 ] > 0 ? 1 : - 1;
		if ( need < 0.9 * much ) beds.push( { of: 'sill', ring: strip( a, g.x, g.z, 0.04, 2 * g.half - 0.04, e * 0.06, e * 0.25 ), foot: g.foot - 0.2, high: 0.19, soil: 0.17, rim: 0.015, kinds: 'flower fern strap hangs cover', need } );

	}
	if ( has( 'roof' ) ) for ( const f of floors ) if ( f.as === 'roof' && ! floors.some( ( o ) => o !== f && o.top > f.top + 1 && within( o, ...middleOf( f.corners ) ) > 0 ) ) {

		// ( a way all round and one between every two )
		const inner = insetBy( f.corners, 1 ), [ x0, x1, z0, z1 ] = boundsOf( { corners: inner } );
		if ( x1 - x0 < 1.2 || z1 - z0 < 1.2 ) continue;
		for ( const [ a, b ] of spread( x0, x1, 3.2, 0.9 ) ) for ( const [ c, d ] of spread( z0, z1, 2, 0.9 ) ) { const ring: Corner[] = [ [ a, d ], [ b, d ], [ b, c ], [ a, c ] ], at: Vec = [ ( a + b ) / 2, f.top, ( c + d ) / 2 ], need = lot( at, 5 ); if ( ring.every( ( [ x, z ] ) => within( { corners: inner, holes: f.holes }, x, z ) > - 0.1 ) && need < 0.2 + much ) beds.push( { of: 'roof bed', ring, foot: f.top, high: 0.45, soil: 0.42, rim: 0.05, kinds: lot( at, 6 ) < 0.4 ? 'food herb' : 'meadow herb shrub slim cover hangs', need: Math.max( 0, 0.8 * ( need - 0.2 ) ) } ); }

	}
	const doors = gaps.filter( ( g ) => g.foot < base + 0.35 );
	for ( const f of facesOfWalls( house.walls.filter( ( w ) => ! w.about && w.as !== 'frieze' && w.as !== 'parapet' ) ) ) {

		if ( f.as !== 'front' || f.at[ 1 ] > base + 1.2 || f.high < 1.6 || f.long < 0.8 ) continue;
		// ( a face's own way goes to the left or to the right of its way out, whichever its wall has )
		const [ x, z ] = [ f.along[ 0 ], f.along[ 2 ] ], e = z * f.out[ 0 ] - x * f.out[ 2 ] > 0 ? 1 : - 1, free = ( s: number, more: number ) => ! doors.some( ( g ) => { const u = ( g.at[ 0 ] - f.at[ 0 ] ) * x + ( g.at[ 2 ] - f.at[ 2 ] ) * z, v = ( g.at[ 0 ] - f.at[ 0 ] ) * f.out[ 0 ] + ( g.at[ 2 ] - f.at[ 2 ] ) * f.out[ 2 ]; return Math.abs( v ) < 0.6 && Math.abs( u - s ) < g.half + more; } ), mid: Vec = [ f.at[ 0 ] + x * f.long / 2, f.at[ 1 ], f.at[ 2 ] + z * f.long / 2 ];
		if ( has( 'foot' ) ) for ( const [ s, t ] of spread( 0.05, f.long - 0.05, 1.3, 0 ) ) { const at: Vec = [ f.at[ 0 ] + x * ( s + t ) / 2, base, f.at[ 2 ] + z * ( s + t ) / 2 ], need = 0.6 * lot( mid, 7 ) + 0.25 * lot( at, 8 ); if ( free( ( s + t ) / 2, 0.75 + ( t - s ) / 2 ) && ! floored( at[ 0 ] + f.out[ 0 ] * 0.5, base, at[ 2 ] + f.out[ 2 ] * 0.5 ) && need < much ) beds.push( { of: 'foot bed', ring: strip( f.at, x, z, s, t, e * 0.02, e * 0.62 ), foot: base - 0.05, high: 0.1, soil: 0.6, rim: 0, kinds: 'herb shrub flower cover fern', need } ); }
		if ( has( 'wires' ) && lot( mid, 9 ) < 0.25 + 0.75 * much ) {

			const holes = f.area.holes.map( ( h ) => { const [ a, b, c, d ] = boundsOf( { corners: h } ); return [ [ a - 0.22, c - 0.15 ], [ b + 0.22, c - 0.15 ], [ b + 0.22, d + 0.25 ], [ a - 0.22, d + 0.25 ] ] as const; } );
			wires.push( { off: 0.09, face: { at: [ f.at[ 0 ] + f.out[ 0 ] * 0.09, f.at[ 1 ], f.at[ 2 ] + f.out[ 2 ] * 0.09 ], along: f.along, up: f.up, out: f.out, area: { corners: f.area.corners, holes }, on: 'wires', of: 'wires', step: 0.34 } } );

		}

	}
	// ---- masses of earth and stone: a bed at their foot, one along every ledge, pots along a terrace one walks on
	const stair = ( x: number, z: number ) => house.flights.some( ( f ) => { const { l, x: u, z: v } = flat( f.from, f.to ), dx = x - f.from[ 0 ], dz = z - f.from[ 2 ], s = dx * u + dz * v, o = Math.abs( dx * v - dz * u ); return s > - 0.7 && s < l + 0.5 && o < f.wide / 2 + 0.35; } ) || house.steps.some( ( q ) => { const dx = x - q.at[ 0 ], dz = z - q.at[ 2 ], s = dx * q.out[ 0 ] + dz * q.out[ 2 ], o = Math.abs( dx * q.out[ 2 ] - dz * q.out[ 0 ] ); return s > - 0.8 && s < q.count * q.tread + 0.5 && o < q.wide / 2 + 0.35; } ), drawn = ( g: Skeleton[ 'grounds' ][ number ] ) => insetBy( g.corners, typeof g.in === 'number' ? g.in : 0 );
	const tops = house.grounds.map( ( g ) => ( { g, ring: drawn( g ), top: g.foot + g.high } ) ), walled = ( x: number, y: number, z: number ) => tops.some( ( o ) => o.top > y + 0.2 && o.g.foot < y + 0.15 && within( { corners: o.g.corners, holes: [] }, x, z ) > - 0.04 ) || house.walls.some( ( w ) => { const { l, x: u, z: v } = flat( w.from, w.to ), dx = x - w.from[ 0 ], dz = z - w.from[ 2 ], s = dx * u + dz * v; return Math.abs( w.from[ 1 ] - y ) < 0.4 && s > - 0.1 && s < l + 0.1 && Math.abs( dx * v - dz * u ) < w.thick / 2 + 0.06; } );
	for ( const { g, ring, top } of tops ) for ( const [ line, y, inward ] of [ [ g.corners, base, false ], [ ring, top, true ] ] as const ) {

		if ( inward ? ! has( 'ledges' ) && ! has( 'pots' ) && ! has( 'turf' ) || g.high < 0.15 : ! has( 'foot' ) || g.foot > base + 0.3 || g.high < 0.35 ) continue;
		line.forEach( ( c, i ) => {

			const a: Vec = [ c[ 0 ], y, c[ 1 ] ], q = line[ ( i + 1 ) % line.length ], b: Vec = [ q[ 0 ], y, q[ 1 ] ], { l, x, z } = flat( a, b ), mid = middleOf( line );
			if ( l < 0.9 ) return;
			// ( to which side the middle of it lies )
			const e = ( ( mid[ 0 ] - a[ 0 ] ) * z - ( mid[ 1 ] - a[ 2 ] ) * x ) > 0 ? 1 : - 1, put = ( s: number, o: number ): Corner => [ a[ 0 ] + x * s + z * o * e, a[ 2 ] + z * s - x * o * e ], way = ( s: number, o: number ): boolean => stair( ...put( s, o ) );
			for ( const [ s, t ] of spread( 0.12, l - 0.12, inward ? 1.4 : 1.3, 0 ) ) {

				const m = ( s + t ) / 2, at: Vec = [ put( m, 0 )[ 0 ], y, put( m, 0 )[ 1 ] ], need = 0.3 * lot( [ mid[ 0 ], y, mid[ 1 ] ], 14 ) + 0.5 * lot( at, 15 );
				if ( need > much || way( m, inward ? 0.3 : - 0.3 ) ) continue;
				if ( ! inward ) { if ( ! walled( ...[ put( m, - 0.4 )[ 0 ], y + 0.1, put( m, - 0.4 )[ 1 ] ] as Vec ) ) beds.push( { of: 'foot bed', ring: strip( a, x, z, s, t, - 0.02 * e, - 0.6 * e ), foot: base - 0.05, high: 0.1, soil: 0.6, rim: 0, kinds: 'herb shrub flower cover fern', need } ); continue; }
				let deep = 0.1;
				while ( deep < 2.4 && ! walled( put( m, deep )[ 0 ], y, put( m, deep )[ 1 ] ) ) deep += 0.1;
				// ( on a ledge nobody walks on earth from edge to edge; where one walks pots, with room behind them )
				if ( deep < 1.5 && y > base + 1 ) { if ( has( 'ledges' ) && deep > 0.32 ) beds.push( { of: 'ledge', ring: strip( a, x, z, s, t, 0.05 * e, ( deep - 0.08 ) * e ), foot: y - 0.02, high: 0.26, soil: 0.28, rim: 0.05, kinds: 'herb shrub flower grass hangs cover', need } ); else if ( has( 'turf' ) && deep > 0.32 && lot( at, 19 ) < 0.62 ) beds.push( { of: 'foot bed', ring: strip( a, x, z, s, t, 0.3 * deep * e, ( deep - 0.03 ) * e ), foot: y - 0.03, high: 0.05, soil: 0.12, rim: 0, kinds: 'young-turf', need } ); }
				else if ( has( 'pots' ) && deep > 0.8 && y < base + 2.5 ) { const r = 0.17 + 0.12 * lot( at, 16 ), [ u, v ] = put( m, 0.34 ); beds.push( { of: 'pot', ring: Array.from( { length: 12 }, ( _, k ): Corner => [ u + r * Math.cos( - k * Math.PI / 6 ), v + r * Math.sin( - k * Math.PI / 6 ) ] ), foot: y, high: 0.26 + 1.1 * r * lot( at, 17 ), soil: 0.34, rim: 0.025, kinds: lot( at, 18 ) < 0.4 ? 'tree shrub palm' : 'flower strap fern shrub lush', need } ); }

			}

		} );

	}
	return { beds, wires };

}
const middleOf = ( ring: readonly Corner[] ): Corner => [ ring.reduce( ( a, c ) => a + c[ 0 ], 0 ) / ring.length, ring.reduce( ( a, c ) => a + c[ 1 ], 0 ) / ring.length ];

/** All that grows on a building and what holds it. `aging`: what time has taken from it, if it is a ruin; `beside`: what else stands there and takes the light. */
export function greenOn( house: Skeleton, green: Green, aging?: Aging, beside: readonly Skeleton[] = [] ): Greenery {

	const { much, wild, seed = 1, climate, beds: own = [], more = [], step = 0.35, kinds, climbs, base = 0 } = green, made = wild < 0.7 ? gardened( house, { ...green, much: much * ( 1 - 0.5 * wild ) } ) : { beds: [], wires: [] }, beds = [ ...own, ...made.beds ], wires = made.wires;
	const lives = CHARACTERS.filter( ( c ) => livesIn( c, climate ) ), known = kinds ? lives.filter( ( c ) => c.grows === 'climbs' || kinds.split( ' ' ).some( ( k ) => c.of === k || c.kinds?.split( ' ' ).includes( k ) ) ) : lives, liked = green.likes ? known.map( ( c ) => ( { ...c, share: ( c.share ?? 1 ) * ( green.likes![ c.of ] ?? 1 ) } ) ) : known;
	const found = steadsOf( house, { step, aging, beds, more: [ ...more, ...wires.map( ( w ) => w.face ) ], base, around: green.around, earth: green.earth, noon: green.noon, beside, only: green.only, bare: green.bare, unswept: wild, earthy: { turf: 0.3, garden: 0.5 } } ), { all } = found, strands: CreptStrand[] = [];
	const gaps = wild < 0.5 ? gapsOf( house ) : [], kept = gaps.length ? ( at: Readonly<Vec>, high: number ): boolean => gaps.some( ( g ) => { const dx = at[ 0 ] - g.at[ 0 ], dz = at[ 2 ] - g.at[ 2 ], u = Math.abs( dx * g.x + dz * g.z ), v = dx * g.out[ 0 ] + dz * g.out[ 2 ]; return v > - 0.1 && v < 1.1 && u < g.half * ( 1 - wild ) && at[ 1 ] < g.head - 0.1 && at[ 1 ] + high > g.foot + 0.5 * ( g.head - g.foot ); } ) : undefined;

	// ---- what sits on the building and lets its roots down
	const sits = [ ...green.stranglers ?? [] ], splits = lives.filter( ( c ) => c.kinds?.split( ' ' ).includes( 'splits' ) ), figs = splits.some( ( c ) => c.of === 'little-fig' );
	if ( ! green.stranglers && wild > 0.55 ) { const heads = all.filter( ( s ) => ( s.on === 'head' || s.on === 'roof' && s.out[ 1 ] > 0.8 || s.on === 'body' && s.out[ 1 ] > 0.8 ) && s.sky > 0.55 && ! s.gap && s.at[ 1 ] > base + 2 && s.room > 4 ).sort( ( a, b ) => lotAt( a.at, 61 + seed ) - lotAt( b.at, 61 + seed ) ); const room = heads.reduce( ( a, s ) => a + s.size ** 2, 0 ); for ( const s of heads ) { if ( sits.length >= 0.35 + ( much * wild - 0.35 ) * 0.09 * room || sits.length > ( s.on === 'body' ? 25 : 14 ) ) break; if ( sits.every( ( q ) => Math.hypot( q.at[ 0 ] - s.at[ 0 ], q.at[ 1 ] - s.at[ 1 ], q.at[ 2 ] - s.at[ 2 ] ) > 5.5 ) && much > 0.4 ) if ( ! figs && splits.length ) { const c = splits[ Math.floor( lotAt( s.at, 67 ) * splits.length ) ]; sits.push( { of: c.of, at: s.at, size: c.sizes[ 0 ] + ( c.sizes[ 1 ] - c.sizes[ 0 ] ) * 0.8 * much * lotAt( s.at, 62 ), roots: Math.floor( 3 * lotAt( s.at, 63 ) ), most: 0.05 } ); } else sits.push( { ...s.on === 'body' && lotAt( s.at, 67 ) < 0.55 ? { of: 'laurel-tree' } : {}, at: s.at, size: ( s.on === 'body' && lotAt( s.at, 67 ) >= 0.55 ? 1.5 : 1 ) * ( 0.45 + 0.75 * much * lotAt( s.at, 62 ) ), roots: 3 + Math.round( 8 * much * lotAt( s.at, 63 ) ) } ); } }
	const trees: PlantPut[] = [];
	for ( const { at, size, roots, of, most = 0.15 * size, rootsOnly } of sits ) {

		// ( they go out to every side and come down where each meets the ground, most of them not far off )
		const from = nearestSteads( all, at, 4, ( s ) => s.on !== 'ground' ), ends = Array.from( { length: roots }, ( _, k ) => { const a = 2 * Math.PI * ( k + 0.8 * lotAt( at, 70 + k ) ) / roots, r = size * ( 0.35 + 1.9 * lotAt( at, 120 + k ) ** 1.4 ); return nearestSteads( all, [ at[ 0 ] + r * Math.cos( a ) * 1.3, base, at[ 2 ] + r * Math.sin( a ) ], 1, ( s ) => s.on === 'ground' && s.sky > 0.05 )[ 0 ]; } ).filter( ( e, k, are ) => e !== undefined && are.indexOf( e ) === k );
		strands.push( ...rootedOver( all, { of: 'root', roots: from, ends, count: roots, far: 60, rises: - 0.35, wanders: 0.75, joins: roots > 16 ? 0.12 : 0.32, apart: 0.1, tip: Math.min( 0.018 * size + 0.02, 0.45 * most ), swells: 0.55, most, seed, eases: ( s ) => s.gap ? 0.5 : s.on === 'ground' ? 0.7 : s.out[ 1 ] < - 0.3 ? 0.15 : 1 } ) );
		if ( ! rootsOnly ) trees.push( { of: of ?? 'little-fig', seed: 1 + Math.floor( 3 * lotAt( at, 64 ) ), at: [ at[ 0 ], at[ 1 ] - 0.05, at[ 2 ] ], x: [ Math.cos( 6.28 * lotAt( at, 65 ) ), 0, Math.sin( 6.28 * lotAt( at, 65 ) ) ], y: [ 0, 1, 0 ], size } );

	}

	// ---- what climbs
	const ivy = known.find( ( c ) => c.grows === 'climbs' ) ?? character( 'wall-creeper' ), plants: PlantPut[] = [], onWires = wires.length > 0 && wild < 0.45;
	if ( climbs || onWires || wild > 0.3 ) {

		const walls = all.reduce( ( n, s ) => n + ( s.on === 'wall' || s.on === 'body' && s.out[ 1 ] < 0.5 ? s.size ** 2 : 0 ), 0 ), roots: number[] = [];
		if ( climbs ) for ( const at of climbs ) roots.push( ...nearestSteads( all, at, 2 ) );
		else {

			// ( it comes up where wall and ground meet; each has its turn )
			const feet = all.map( ( s, i ) => [ s, i ] as const ).filter( ( [ s ] ) => onWires ? s.on === 'wires' && s.at[ 1 ] < base + 0.8 : ( s.on === 'ground' || s.on === 'bed' ) && s.near.some( ( j ) => all[ j ].out[ 1 ] < 0.5 && all[ j ].on !== 'felt' ) ).sort( ( a, b ) => lotAt( a[ 0 ].at, 51 + seed ) - lotAt( b[ 0 ].at, 51 + seed ) ), most = onWires ? feet.length * 0.35 * much : 1 + much * wild * walls / 90;
			for ( const [ s, i ] of feet ) { if ( roots.length >= most ) break; if ( roots.every( ( r ) => Math.hypot( all[ r ].at[ 0 ] - s.at[ 0 ], all[ r ].at[ 2 ] - s.at[ 2 ] ) > ( onWires ? 1.1 : 3 ) ) ) roots.push( i ); }

		}
		if ( roots.length ) {

			const { cover, strands: stems } = creptOver( all, { of: 'stem', roots, far: onWires ? 2 + 8 * much : 1.5 + 13 * much ** 1.3, late: ( r ) => climbs || onWires ? 0 : 0.7 * lotAt( all[ r ].at, 53 + seed ) ** 1.5, rises: 0.5, wanders: onWires ? 0.35 : 0.8, eases: clingingTo( wild, onWires, seed ), seed, tip: 0.0022, swells: 0.42, most: 0.05 + 0.06 * wild, least: 0.004 } );
			strands.push( ...stems );
			plants.push( ...cladInLeaves( all, cover, ivy, { wild, seed, thick: 1.15 } ) );

		}

	}
	const rest = plantedOn( found, liked, { much, wild, seed, climate, beds, close: green.close, drift: green.drift, layers: green.layers, kept } );
	return { plants: [ ...trees, ...plants, ...rest ], beds: beds.filter( ( b ) => ( b.need ?? 0 ) <= much ), wires, strands, steads: all };

}
/** How green a place is, from nothing to 1, for what grows only here and there. */
export const lush = ( at: Readonly<Vec>, over = 3 ): number => 0.5 + 0.5 * noise3( at[ 0 ] / over, at[ 1 ] / over, at[ 2 ] / over );
