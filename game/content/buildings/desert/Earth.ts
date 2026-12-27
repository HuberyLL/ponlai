// Buildings of earth as skeletons: a mosque of mud with its beams standing out, a castle of rammed earth with
// four towers that lean in, a village of such castles on a slope.
//
// Earth asks for thick walls that grow thinner upward, small openings, flat roofs on palm trunks, and a coat put
// on by hand every year, for which the beams that stand out of the wall are the scaffold.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Skeleton, bones, box, carried, evenly, moved, terraced, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { bayed, opens, paved, tipped } from './Planning.ts';

/** Beams that stand out of a face in bundles of three: the face's left end and its way, where along it, how high. */
const bristles = ( at: Vec, way: Vec, places: readonly number[], heights: readonly number[], { out = 0.62, lean = 0 }: { out?: number; lean?: number } = {} ): Skeleton => bones( { bars: heights.flatMap( ( y ) => places.flatMap( ( s ) => [ - 1, 0, 1 ].map( ( e ) => { const o: Vec = [ - way[ 2 ], 0, way[ 0 ] ], p = ( d: number ): Vec => [ at[ 0 ] + way[ 0 ] * ( s + 0.13 * e ) + o[ 0 ] * d, at[ 1 ] + y + 0.07 * ( e ? 0 : 1 ), at[ 2 ] + way[ 2 ] * ( s + 0.13 * e ) + o[ 2 ] * d ]; return { as: 'beam' as const, of: 'toron', from: p( - 0.5 - lean * y ), to: p( out - lean * y + 0.05 * Math.sin( 7 * s + e + y ) ), high: 0.11, wide: 0.11 }; } ) ) ) } );

/** A mosque of mud on a terrace: a wall with a rib and a cone between every two of its fields, three towers that stand out of it, beams over all. */
export function earthMosque( { long = 50, high = 9.6, tower = 16, terrace = 3, ribs = 18, deep = 26 }: { long?: number; high?: number; tower?: number; terrace?: number; ribs?: number; deep?: number } = {} ): Skeleton {

	const y = terrace, places = [ - 0.31 * long, 0, 0.31 * long ], widths = [ 5.6, 7, 5.6 ], front = deep / 2, each = long / ribs, xs = Array.from( { length: ribs + 1 }, ( _, k ) => - long / 2 + k * each ), clear = xs.filter( ( x ) => places.every( ( p, i ) => Math.abs( x - p ) > widths[ i ] / 2 + 0.2 ) ), mids = xs.slice( 1 ).map( ( x ) => x - each / 2 ).filter( ( x ) => places.every( ( p, i ) => Math.abs( x - p ) > widths[ i ] / 2 + 0.5 ) );
	const hall = carried( { on: box( long, deep ), of: 'wall', thick: 1, storeys: [ { high, opens: [ [ opens( 'bare', mids.map( ( x ) => x + long / 2 ), 0.5, 4.6, 0.8 ), opens( 'bare', mids.map( ( x ) => x + long / 2 ), 0.42, 2, 0.7 ) ], [ opens( 'bare', bayed( 6, deep ), 0.6, 4.6, 0.8 ), opens( 'earthdoor', deep * 0.62, 1.3, 0, 2.3 ) ], undefined, [ opens( 'bare', bayed( 6, deep ), 0.6, 4.6, 0.8 ), opens( 'earthdoor', deep * 0.38, 1.3, 0, 2.3 ) ] ] } ] }, y );
	/** a rib on a face, from the ground past the wall's head, a cone on it */
	const rib = ( x: number, z: number, wide: number, out: number, top: number, foot = y ) => together( carried( { on: box( wide, out + 0.6, [ x, z + out / 2 - 0.3 ] ), of: 'rib', thick: Math.min( wide, out + 0.6 ) / 2 - 0.01, storeys: [ { high: top - foot } ] }, foot ), bones( { posts: [ tipped( [ x, top - 0.14, z + out / 2 - 0.3 ], 1.9 * Math.min( 1, wide / 0.95 ), 'pinnacle' ) ] } ) );
	const towers = places.map( ( x, i ) => { const w = widths[ i ], h = i === 1 ? tower : tower - 1.2, out = 2.2, z = front + out; return together(
		carried( { on: box( w, out + 2.6, [ x, front + ( out - 2.6 ) / 2 ] ), of: 'tower', thick: 1.2, storeys: [ { high: h, opens: [ [ opens( 'bare', evenly( 3, w, 1.5 ), 0.5, 0.52 * h, 0.7 ), opens( 'bare', evenly( 2, w, 2.1 ), 0.5, 0.72 * h, 0.7 ), opens( 'niche', w / 2, 1.2, 0.6, 3.1 ) ] ] } ] }, y ),
		...[ - 1, - 0.33, 0.33, 1 ].map( ( e ) => rib( x + e * ( w / 2 - 0.45 ), z, 0.8, 0.6, y + h - ( Math.abs( e ) < 1 ? 0 : 0.6 ) ) ),
		// (its head steps in once more under the tallest cone)
		carried( { on: box( 0.56 * w, 2.7, [ x, front + 0.1 ] ), of: 'tower', thick: 1.3, storeys: [ { high: 1.9 } ] }, y + h - 0.1 ), bones( { posts: [ tipped( [ x, y + h + 1.65, front + 0.1 ], i === 1 ? 3.3 : 2.8, 'pinnacle' ), ...[ - 1, 1 ].map( ( e ) => tipped( [ x + 0.42 * e * w, y + h - 0.12, front - 0.3 ], 1.5, 'pinnacle' ) ) ] } ), bristles( [ x - w / 2, y, z ], [ 1, 0, 0 ], [ 0.31 * w, 0.5 * w, 0.69 * w ], [ 4.2, 6, 7.8, 9.6, 11.4, 13.2 ].filter( ( v ) => v < h - 1.2 ), { lean: 0.03 } ),
	); } );
	const roof = Array.from( { length: 7 }, ( _, i ) => Array.from( { length: 4 }, ( _q, j ): [ number, number ] => [ - long / 2 + ( i + 0.5 ) * long / 7, - deep / 2 + ( j + 0.5 ) * deep / 4 ] ) ).flat();
	return together(
		hall, ...clear.map( ( x ) => rib( x, front, 0.95, 0.75, y + high + 0.3 ) ), ...[ 1, - 1 ].flatMap( ( e ) => Array.from( { length: 8 }, ( _, k ) => moved( rib( 0, 0, 0.95, 0.65, y + high + 0.1 ), [ e * long / 2, 0, - deep / 2 + ( k + 0.5 ) * deep / 8 ], e * Math.PI / 2 ) ) ), ...towers,
		bristles( [ - long / 2, y, front ], [ 1, 0, 0 ], mids.map( ( x ) => x + long / 2 ), [ 3.5, 5.8, 7.6 ], { lean: 0.03 } ), bristles( [ long / 2, y, deep / 2 ], [ 0, 0, - 1 ], bayed( 8, deep ).map( ( v ) => v - deep / 16 ).filter( ( v ) => v > 1 ), [ 3.4, 6.4, 8 ], { lean: 0.03 } ),
		bones( { floors: [ { as: 'roof', of: 'earth', corners: box( long - 1, deep - 1 ), holes: [], top: y + high - 0.55, thick: 0.35, way: [ 0, 0, 1 ] } ], posts: roof.map( ( [ x, z ] ) => tipped( [ x, y + high - 0.56, z ], 0.35, 'vent' ) ) } ),
		carried( { on: box( long + 14, deep + 16, [ 0, 3 ] ), of: 'terrace', thick: 1.2, storeys: [ { high: terrace + 0.35 } ] } ), paved( long + 13, deep + 15, [ 0, 3 ], terrace, 'earth' ),
		// (steps between two cones up to the terrace)
		...[ - 0.31, 0.31 ].map( ( e ) => bones( { flights: [ { from: [ e * long, 0, deep / 2 + 14 ], to: [ e * long, terrace, deep / 2 + 10.6 ], wide: 4.2, count: 16, open: false } ], posts: [ - 1, 1 ].map( ( q ) => tipped( [ e * long + q * 2.7, terrace + 0.3, deep / 2 + 10.4 ], 1.3, 'pinnacle' ) ) } ) ),
	);

}

export interface EarthCastle { wide?: number; deep?: number; high?: number; tower?: { wide: number; high: number }; storeys?: number; door?: number }
/** A house like a castle: walls of rammed earth round a small court, a tower on each corner that leans in as it rises, its upper part of small bricks set in patterns, a horn of steps on each of its corners. */
export function earthCastle( { wide = 13, deep = 12, high = 9.4, tower = { wide: 3.6, high: 13.2 }, door = 0.5 }: EarthCastle = {} ): Skeleton {

	const t = tower.wide, top = tower.high, low = 0.62 * top, slits = ( w: number ) => [ { ...opens( 'niche', evenly( 3, w, 0.8 ), 0.34, 0.45, 1.9 ), ring: 0.1 }, { ...opens( 'niche', evenly( 4, w, 0.62 ), 0.22, 2.75, 0.62 ), ring: 0.08 }, { ...opens( 'bare', w / 2, 0.3, 3.7, 0.42 ), ring: 0.1 } ];
	const corner = ( x: number, z: number ) => together( carried( { on: box( t, t, [ x, z ] ), of: 'tower', thick: 0.55, storeys: [ { high: low, opens: Array.from( { length: 4 }, () => [ opens( 'bare', t / 2, 0.24, 0.62 * low, 0.5 ) ] ) } ] } ), carried( { on: box( t - 0.4, t - 0.4, [ x, z ] ), of: 'worked', thick: 0.34, storeys: [ { high: top - low, opens: Array.from( { length: 4 }, () => slits( t - 0.4 ) ) } ], head: { of: 'parapet', thick: 0.3, high: 0.4 } }, low ), bones( { posts: [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].map( ( [ a, b ] ) => tipped( [ x + a * ( t / 2 - 0.52 ), top + 0.32, z + b * ( t / 2 - 0.52 ) ], 0.36 * t - 0.1, 'horn' ) ) } ), bones( { floors: [ { as: 'roof', of: 'earth', corners: box( t - 0.6, t - 0.6, [ x, z ] ), holes: [], top: top - 0.05, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) );
	const w = wide - 2 * t + 0.4, x0 = t - 0.2, windows = [ { ...opens( 'grille', evenly( 2, wide, t + 1.1 ), 0.62, 0.62 * high, 0.95 ) } ];
	return together(
		carried( { on: box( wide, deep ), of: 'wall', thick: 0.75, storeys: [ { high, opens: [ [ opens( 'earthdoor', x0 + w * door, 1.35, 0, 2.25 ), ...windows, { ...opens( 'niche', evenly( 5, wide, t + 0.7 ), 0.3, high - 1.55, 0.75 ), ring: 0.1 } ], windows, windows, windows ] } ], head: { of: 'steps', thick: 0.3, high: 0.6, sill: 0.12, merlon: 0.55, gap: 0.55 } } ),
		...[ - 1, 1 ].flatMap( ( a ) => [ - 1, 1 ].map( ( b ) => corner( a * ( wide / 2 - t / 2 + 0.35 ), b * ( deep / 2 - t / 2 + 0.35 ) ) ) ),
		bones( { floors: [ { as: 'roof', of: 'earth', corners: box( wide - 0.8, deep - 0.8 ), holes: [], top: high - 0.05, thick: 0.35, way: [ 0, 0, 1 ] } ] } ), bristles( [ - wide / 2, 0, deep / 2 ], [ 1, 0, 0 ], evenly( 5, wide, t + 0.7 ), [ high - 2.1 ], { out: 0.3 } ),
	);

}
/** A plain house of one or two boxes, a ladder's hole for a window. */
export function earthHouse( { wide = 7, deep = 6, high = 3.4, upper = 0.55, door = 0.3 }: { wide?: number; deep?: number; high?: number; upper?: number; door?: number } = {} ): Skeleton {

	const u = wide * upper;
	return together( carried( { on: box( wide, deep ), of: 'wall', thick: 0.55, storeys: [ { high, opens: [ [ opens( 'earthdoor', wide * door, 1.05, 0, 1.95 ), opens( 'bare', wide * ( door + 0.42 ), 0.42, 1.8, 0.5 ) ], [ opens( 'bare', deep / 2, 0.4, 1.9, 0.5 ) ] ] } ], head: { of: 'parapet', thick: 0.35, high: 0.45 } } ), bones( { floors: [ { as: 'roof', of: 'earth', corners: box( wide - 0.6, deep - 0.6 ), holes: [], top: high - 0.02, thick: 0.3, way: [ 0, 0, 1 ] } ] } ), bristles( [ - wide / 2, 0, deep / 2 ], [ 1, 0, 0 ], evenly( Math.round( wide / 1.1 ), wide, 0.8 ), [ high - 0.32 ], { out: 0.28 } ),
		...upper ? [ carried( { on: box( u, deep * 0.8, [ ( u - wide ) / 2, - 0.1 * deep ] ), of: 'wall', thick: 0.45, storeys: [ { high: 2.6, opens: [ [ opens( 'bare', evenly( 2, u, 1 ), 0.42, 1.1, 0.6 ) ], [ opens( 'earthdoor', deep * 0.5, 0.85, 0, 1.7 ) ] ] } ], head: { of: 'parapet', thick: 0.3, high: 0.35 } }, high ), bones( { floors: [ { as: 'roof', of: 'earth', corners: box( u - 0.5, deep * 0.8 - 0.5, [ ( u - wide ) / 2, - 0.1 * deep ] ), holes: [], top: high + 2.58, thick: 0.3, way: [ 0, 0, 1 ] } ] } ) ] : [] );

}
/** A walled village on a hill: the hill in steps held by walls of earth, each with a row of houses that looks out over the one below, castles of earth along its foot, a store for the grain with a wall of its own on the top. `tiers`: how many steps, how high and how deep each is. */
export function earthVillage( { tiers = 6, step = 3.5, tread = 7.4 }: { tiers?: number; step?: number; tread?: number } = {} ): Skeleton {

	const H = ( w: number, d: number, h: number, u: number, door = 0.3 ) => earthHouse( { wide: w, deep: d, high: h, upper: u, door } );
	// (the top is no circle, nor are the steps below it)
	const top = Array.from( { length: 14 }, ( _, k ): Corner => { const a = 2 * Math.PI * ( k - 6.5 ) / 14, r = 1 + 0.16 * Math.sin( 2 * a + 0.7 ) + 0.09 * Math.sin( 5 * a ); return [ 4 + 15 * r * Math.sin( a ), - tiers * tread - 7 + 8 * r * Math.cos( a ) ]; } );
	const rings = terraced( top, Array.from( { length: tiers }, ( _, k ) => ( { high: step, out: k === tiers - 1 ? 0 : tread } ) ) ).grounds, ground = rings.map( ( { corners, foot, high }, k ) => together( carried( { on: corners, of: 'terrace', thick: 0.8, storeys: [ { high: high + 0.25 } ] }, foot ), bones( { floors: [ { as: 'floor', of: 'earth', corners: widened( corners, - 0.3 ), holes: k < tiers - 1 ? [ widened( rings[ k + 1 ].corners, - 0.6 ) ] : [], top: foot + high, thick: 0.2, way: [ 1, 0, 0 ] } ] } ) ) );
	/** the houses of a step: along the part of its edge that looks to the front, their faces a little behind it */
	const KINDS: ReadonlyArray<readonly [ wide: number, deep: number, high: number, upper: number, door: number ]> = [ [ 7.6, 6.2, 3.6, 0.55, 0.3 ], [ 6.2, 5.6, 3.3, 0, 0.62 ], [ 8.6, 6.4, 3.8, 0.45, 0.6 ], [ 5.8, 5.8, 3.4, 0.7, 0.3 ], [ 7, 6, 5.4, 0, 0.35 ], [ 9.2, 6.2, 3.5, 0.6, 0.55 ] ];
	const houses = rings.slice( 0, - 1 ).flatMap( ( { corners, foot, high }, k ) => {

		const edge = widened( corners, - 0.9 ), n = edge.length, out: Skeleton[] = [], way = edge.map( ( p, i ) => ( { p, q: edge[ ( i + 1 ) % n ] } ) ).filter( ( { p, q } ) => q[ 0 ] - p[ 0 ] > 0.55 * Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) );
		let next = k * 2, from = 0.6 + 1.7 * ( k % 3 );
		for ( const { p, q } of way ) {

			const l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), d = [ ( q[ 0 ] - p[ 0 ] ) / l, ( q[ 1 ] - p[ 1 ] ) / l ];
			// (every fifth one is left out: a lane, a yard)
			for ( ;; next ++ ) { const [ w, deep, h, u, door ] = KINDS[ next % KINDS.length ]; if ( from + w > l + 1.2 ) { from = Math.max( 0.5, from - l + 0.8 ); break; } const s = from + w / 2, back = deep / 2 + 0.25 * ( next % 3 ); if ( next % 5 !== 3 ) out.push( moved( H( w, deep, h, u, door ), [ p[ 0 ] + d[ 0 ] * s + d[ 1 ] * back, foot + high, p[ 1 ] + d[ 1 ] * s - d[ 0 ] * back ], - Math.atan2( d[ 1 ], d[ 0 ] ) ) ); from += w + 0.3 + 0.5 * ( next % 2 ); }

		}
		return out;

	} );
	const front = Math.max( ...rings[ 0 ].corners.map( ( c ) => c[ 1 ] ) ), castle = ( x: number, z: number, turn: number, of: EarthCastle ) => moved( earthCastle( of ), [ x, 0, front + z ], turn );
	return together(
		...ground, ...houses,
		castle( - 12.5, 5, 0.03, { wide: 13, deep: 11.5 } ), castle( 12.5, 4.2, 0.08, { wide: 11.5, deep: 10, high: 8.4, tower: { wide: 3.2, high: 12 } } ), castle( - 32, 2.5, - 0.16, { wide: 11, deep: 10, high: 8.6, tower: { wide: 3.1, high: 11.6 } } ), castle( 33, 1.5, 0.2, { wide: 12, deep: 10.5, high: 9, tower: { wide: 3.3, high: 12.6 } } ), moved( H( 6.4, 6, 3.4, 0, 0.6 ), [ 0.6, 0, front + 4 ] ), moved( H( 7.5, 6, 3.5, 0.5 ), [ - 22, 0, front + 5 ], - 0.08 ), moved( H( 8, 6.4, 3.6, 0.6 ), [ 22.6, 0, front + 4.6 ], 0.12 ),
		moved( earthCastle( { wide: 9, deep: 8, high: 5.6, tower: { wide: 2.6, high: 8.2 } } ), [ 5, tiers * step, - tiers * tread - 8 ], 0.1 ),
		...[ [ - 27, 22 ], [ 21, 40 ] ].map( ( [ x, w ] ) => carried( { on: box( w, 0.7, [ x, front + 15 ] ), of: 'terrace', thick: 0.34, storeys: [ { high: 2.6 } ] } ) ), paved( 190, 60, [ 0, front + 22 ], 0, 'earth' ),
	);

}
