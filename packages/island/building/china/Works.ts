// What is built of masonry through and through in old China: the gate in a city's wall, a bridge, dwellings cut
// into a cliff, the round house of a clan.
//
// All of them are walls with arches in them, barrels behind the arches, and something laid on the top. A hall can
// stand on any of them.
import { type Bay, type Corner, type Hole, type Roof, type Skeleton, type Vec, type Wall, bones, moved, rectangle, ringOf, roundRun, saddled, terraced, together, widened } from '../../../render/building.ts';
import { LAID, smallHouse } from './Frames.ts';
import { railAt } from './Gates.ts';

const level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ], sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** Walls round an outline, their faces in it, each with what it leaves open. */
function body( corners: readonly Corner[], high: number, thick: number, of: string, holes: ( side: number, long: number ) => Wall[ 'holes' ] = () => undefined, foot = 0 ): Wall[] {

	const at = widened( corners, - thick / 2 );
	return at.map( ( [ x, z ], i ): Wall => { const [ u, v ] = at[ ( i + 1 ) % at.length ], l = Math.hypot( u - x, v - z ); return { as: 'wall', of, from: [ x, foot, z ], to: [ u, foot, v ], thick, head: level( l, high ), out: [ - ( v - z ) / l, 0, ( u - x ) / l ], holes: holes( i, l ) }; } );

}

export interface Passage { /** how far from the middle, how wide, how high in its middle */ at: number; wide: number; high: number }
/** A block of masonry with passages through it, teeth along its front and its sides and a low wall behind; a hall on it, if there is one. `lean`: how much further out its foot is than its head. */
export function cityGate( long: number, deep: number, high: number, { passages = [ { at: 0, wide: 4.2, high: 5 } ], hall, teeth = 1.75 }: { passages?: readonly Passage[]; hall?: Skeleton; teeth?: number } = {} ): Skeleton {

	const THICK = 0.9, RING = 0.4, corners = rectangle( long, deep ), out = bones( {
		walls: body( corners, high, THICK, 'base', ( side, l ) => side % 2 ? undefined : passages.map( ( { at, wide, high: up } ) => ( { at: l / 2 + ( side ? - at : at ), wide, foot: 0, head: up - wide / 2, rise: wide / 2, ring: RING } ) ) ),
		floors: [ { as: 'roof', of: 'base', corners: widened( corners, - 0.3 ), holes: [], top: high, thick: 0.2, way: [ 1, 0, 0 ] } ],
	} );
	for ( const { at, wide, high: up } of passages ) {

		const z = deep / 2 - THICK, spring = up - wide / 2, T = 0.5;
		for ( const e of [ - 1, 1 ] ) out.walls.push( { as: 'wall', of: 'base', from: [ at + e * ( wide / 2 + T / 2 ), 0, - z ], to: [ at + e * ( wide / 2 + T / 2 ), 0, z ], thick: T, head: level( 2 * z, spring ), out: [ - e, 0, 0 ] } );
		out.vaults.push( { of: 'base', as: 'barrel', corners: [ [ at - wide / 2, z ], [ at - wide / 2, - z ], [ at + wide / 2, - z ], [ at + wide / 2, z ] ], spring, rise: wide / 2, thick: RING } );
		out.floors.push( { as: 'floor', of: 'road', corners: rectangle( wide, deep + 0.6 ).map( ( [ x, y ] ): Corner => [ x + at, y ] ), holes: [], top: 0.03, thick: 0.14, way: [ 0, 0, 1 ] } );

	}
	const [ a, b, c, d ] = widened( corners, - 0.21 );
	out.rails.push( railAt( [ d, a, b, c ], high, teeth, { as: 'battlement', of: 'base' } ), railAt( [ c, d ], high, 0.95, { as: 'parapet', of: 'base' } ) );
	return hall ? together( out, moved( hall, [ 0, high, 0 ] ) ) : out;

}

/** A bridge of stone or brick on so many arches, steps up to its crown from both ends, a rail along either side. `spans`: how wide each arch is; `flat`: how high one is, a share of half its width. */
export function bridge( spans: readonly number[], { wide = 3.2, flat = 0.9, crown = 1.6, over = 0.75, pier = 0.9, rail = 0.95 }: { wide?: number; flat?: number; crown?: number; over?: number; pier?: number; rail?: number } = {} ): Skeleton {

	const THICK = 0.4, RING = 0.32, SPRING = 0.35, tallest = Math.max( ...spans ) / 2 * flat, top = SPRING + tallest + RING + over, count = Math.round( top / 0.14 ), tread = 0.34, run = count * tread, length = sum( spans ) + pier * ( spans.length - 1 );
	const half = Math.max( length / 2 + 0.6, crown / 2 + run ), flight = half - crown / 2, whole = 2 * half, out = bones(), at: number[] = [];
	let x = - length / 2;
	for ( const span of spans ) { at.push( x + span / 2 ); x += span + pier; }
	const holes = spans.map( ( span, i ) => ( { at: half + at[ i ], wide: span, foot: 0, head: SPRING, rise: span / 2 * flat, ring: RING } ) ), head: Wall[ 'head' ] = [ [ 0, 0.05 ], [ flight, top - 0.1 ], [ whole - flight, top - 0.1 ], [ whole, 0.05 ] ];
	for ( const e of [ 1, - 1 ] ) {

		const z = e * ( wide / 2 - THICK / 2 );
		out.walls.push( { as: 'wall', of: 'base', from: [ - e * half, 0, z ], to: [ e * half, 0, z ], thick: THICK, head, out: [ 0, 0, e ], holes: e > 0 ? holes : holes.map( ( h ) => ( { ...h, at: whole - h.at } ) ) } );
		const edge = e * ( wide / 2 - 0.13 ), line: Vec[] = [ [ - half + 0.1, 0.08, edge ], [ - crown / 2, top, edge ], [ crown / 2, top, edge ], [ half - 0.1, 0.08, edge ] ];
		if ( rail ) out.rails.push( { as: 'rail', of: 'terrace', line: e > 0 ? line : line.reverse(), high: rail } );
		out.steps.push( { at: [ e * crown / 2, top, 0 ], out: [ e, 0, 0 ], wide: wide - 0.56, high: top, count, tread: flight / count } );

	}
	out.grounds.push( { corners: rectangle( crown, wide - 0.05 ), foot: top - 0.16, high: 0.16 } );
	const z = wide / 2 - THICK;
	spans.forEach( ( span, i ) => out.vaults.push( { of: 'base', as: 'barrel', corners: [ [ at[ i ] - span / 2, z ], [ at[ i ] - span / 2, - z ], [ at[ i ] + span / 2, - z ], [ at[ i ] + span / 2, z ] ], spring: SPRING, rise: span / 2 * flat, thick: RING } ) );
	return out;

}

/** What a wall opens to in its whole thickness, and what closes it. */
export interface Opened extends Hole { fill?: Bay[ 'fill' ]; sill?: number }
/** A wall with these openings, a door or a window in each that has one: in the middle of the wall, or behind it where an arch closes it over. */
export function opened( wall: Wall, all: readonly Opened[] ): Pick<Skeleton, 'walls' | 'bays'> {

	const { from, to, out, thick } = wall, l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), d: Vec = [ ( to[ 0 ] - from[ 0 ] ) / l, 0, ( to[ 2 ] - from[ 2 ] ) / l ], right = d[ 0 ] * out[ 2 ] - d[ 2 ] * out[ 0 ] > 0 ? 1 : - 1;
	return {
		walls: [ { ...wall, holes: [ ...wall.holes ?? [], ...all.map( ( { fill: _fill, sill: _sill, ...hole } ) => hole ) ] } ],
		bays: all.flatMap( ( { at, wide, foot, head, rise = 0, fill, sill = 0 } ): Bay[] => {

			if ( ! fill ) return [];
			const back = rise ? - thick / 2 - 0.06 : 0, half = wide / 2 + ( rise ? 0.07 : 0 ), put = ( e: number ): Vec => [ from[ 0 ] + d[ 0 ] * ( at + e * right * half ) + out[ 0 ] * back, from[ 1 ] + foot, from[ 2 ] + d[ 2 ] * ( at + e * right * half ) + out[ 2 ] * back ];
			return [ { fill, from: put( - 1 ), to: put( 1 ), high: head - foot + rise + ( rise ? 0.06 : 0 ), out, post: 0.06, sill } ];

		} ),
	};

}

/** A bridge whose road goes over it in one shallow curve, on so many arches. `flat`: how high each is, a share of half its width; `shoulders`: so many small arches stand on the great one's back on either side, so that high water goes through them; `low`: how high the road is at its ends, on the banks. */
export function roadBridge( spans: readonly number[], { wide = 6, flat = 0.4, over = 0.45, pier = 1.2, beyond = 5, low: said, shoulders = 0, rail = 1.05 }: { wide?: number; flat?: number; over?: number; pier?: number; beyond?: number; low?: number; shoulders?: number; rail?: number } = {} ): Skeleton {

	const THICK = 0.5, SPRING = 0.4, ring = 0.36 + 0.018 * Math.max( ...spans ), length = sum( spans ) + pier * ( spans.length - 1 ), half = length / 2 + beyond, low = said ?? ( spans.length > 1 ? 0.96 : 0.55 ) * ( SPRING + spans[ 0 ] / 2 * flat + ring + over ), out = bones(), arches: Array<{ x: number; wide: number; spring: number; rise: number; ring: number }> = [];
	let x = - length / 2;
	for ( const span of spans ) { arches.push( { x: x + span / 2, wide: span, spring: SPRING, rise: span / 2 * flat, ring } ); x += span + pier; }
	const top = Math.max( ...arches.map( ( a ) => low + ( a.spring + a.rise + a.ring + over - low ) / ( 1 - ( a.x / half ) ** 2 ) ) ), R = ( half * half + ( top - low ) ** 2 ) / 2 / ( top - low ), road = ( u: number ) => top - R + Math.sqrt( Math.max( 0, R * R - u * u ) );
	const [ great ] = arches, back = ( u: number ) => { const r = ( great.wide ** 2 / 4 + great.rise ** 2 ) / 2 / great.rise; return great.spring + great.rise - r + Math.sqrt( Math.max( 0, ( r + great.ring ) ** 2 - u * u ) ); };
	for ( let k = 0, edge = 0.5 * great.wide + 0.02 * great.wide; k < shoulders; k ++ ) {

		// (the outer one is the wider; it stands on the back of the great one, which is its floor)
		const w = great.wide * ( 0.1 - 0.024 * k ), u = edge - w / 2, own = 0.45 * ring, spring = Math.min( road( edge ) - 0.6 * over - own - w / 2, road( u ) - over - own - w / 2 );
		if ( spring < back( u - w / 2 ) - 0.35 * w ) break;
		for ( const e of [ - 1, 1 ] ) arches.push( { x: e * u, wide: w, spring, rise: w / 2, ring: own } );
		edge -= w + 0.045 * great.wide;

	}
	const m = 2 * Math.ceil( half / 0.8 ), at = ( k: number ) => - half + 2 * half * k / m, holes = arches.map( ( { x: u, wide: w, spring, rise, ring: r }, i ): Hole => ( { at: half + u, wide: w, foot: i < spans.length ? 0 : Math.min( back( Math.abs( u ) + w / 2 ), spring - 0.02 ), head: spring, rise, ring: r, arch: 'arc' } ) ), z = wide / 2 - THICK;
	for ( const e of [ 1, - 1 ] ) {

		out.walls.push( { as: 'wall', of: 'bridge', from: [ - e * half, 0, e * ( wide / 2 - THICK / 2 ) ], to: [ e * half, 0, e * ( wide / 2 - THICK / 2 ) ], thick: THICK, head: Array.from( { length: m + 1 }, ( _, k ) => [ at( k ) + half, road( at( k ) ) - 0.12 ] as const ), out: [ 0, 0, e ], holes: e > 0 ? holes : holes.map( ( h ) => ( { ...h, at: 2 * half - h.at } ) ) } );
		const n = 2 * Math.round( half / 2.6 ), line = Array.from( { length: n + 1 }, ( _, k ): Vec => { const u = - half + 0.1 + ( 2 * half - 0.2 ) * k / n; return [ u, road( u ) + 0.01, e * ( wide / 2 - 0.16 ) ]; } );
		if ( rail ) out.rails.push( { as: 'rail', of: 'terrace', line: e > 0 ? line : line.reverse(), high: rail } );

	}
	out.vaults.push( { of: 'road', as: 'barrel', corners: [ [ - half, wide / 2 - 0.02 ], [ - half, - wide / 2 + 0.02 ], [ half, - wide / 2 + 0.02 ], [ half, wide / 2 - 0.02 ] ], spring: low - 0.12, rise: top - low, thick: 0.12, seen: 'outside' } );
	arches.forEach( ( { x: u, wide: w, spring, rise, ring: r }, i ) => {

		out.vaults.push( { of: 'bridge', as: 'barrel', corners: [ [ u - w / 2, z ], [ u - w / 2, - z ], [ u + w / 2, - z ], [ u + w / 2, z ] ], spring, rise, thick: r, seen: shoulders && ! i ? 'both' : 'inside' } );
		for ( const e of i < spans.length ? [] : [ - 1, 1 ] ) { const a = u + e * ( w / 2 + 0.15 ), foot = back( Math.abs( a ) ) - 0.1; if ( spring - foot > 0.2 ) out.walls.push( { as: 'wall', of: 'bridge', from: [ a, foot, z ], to: [ a, foot, - z ], thick: 0.3, head: level( 2 * z, spring - foot ), out: [ - e, 0, 0 ] } ); }

	} );
	return out;

}

/** Dwellings side by side in a cliff, or behind a face of brick: a barrel each, its front closed by a lattice as high as the arch. */
export function caves( count: number, { wide = 3.1, deep = 5, pier = 1.1, high = 5.2 }: { wide?: number; deep?: number; pier?: number; high?: number } = {} ): Skeleton {

	const each = wide + pier, long = count * each + pier, SPRING = 1.75, RING = 0.27, THICK = 0.6, out = bones(), at = Array.from( { length: count }, ( _, i ) => ( i - ( count - 1 ) / 2 ) * each ), rise = wide / 2;
	out.walls.push( { as: 'free', of: 'face', from: [ - long / 2, 0, - THICK / 2 ], to: [ long / 2, 0, - THICK / 2 ], thick: THICK, head: level( long, high ), out: [ 0, 0, 1 ], holes: at.map( ( x ) => ( { at: long / 2 + x, wide, foot: 0, head: SPRING, rise, ring: RING } ) ) } );
	at.forEach( ( x, i ) => {

		for ( const e of [ - 1, 1 ] ) out.walls.push( { as: 'wall', of: 'cave', from: [ x + e * ( wide / 2 + 0.15 ), 0, - THICK ], to: [ x + e * ( wide / 2 + 0.15 ), 0, - deep ], thick: 0.3, head: level( deep - THICK, SPRING ), out: [ - e, 0, 0 ] } );
		out.walls.push( { as: 'wall', of: 'cave', from: [ x - wide / 2 - 0.2, 0, - deep - 0.15 ], to: [ x + wide / 2 + 0.2, 0, - deep - 0.15 ], thick: 0.3, head: level( wide + 0.4, SPRING + rise + 0.2 ), out: [ 0, 0, 1 ] } );
		out.vaults.push( { of: 'cave', as: 'barrel', corners: [ [ x - wide / 2, - THICK ], [ x - wide / 2, - deep ], [ x + wide / 2, - deep ], [ x + wide / 2, - THICK ] ], spring: SPRING, rise, thick: RING } );
		// (what closes it is square, and stands behind the arch: its corners are not seen)
		out.bays.push( { fill: i % 2 ? 'window' : 'leaves', from: [ x - wide / 2 - 0.06, 0, - THICK - 0.09 ], to: [ x + wide / 2 + 0.06, 0, - THICK - 0.09 ], high: SPRING + rise + 0.06, out: [ 0, 0, 1 ], post: 0.09, sill: 0.95 } );

	} );
	return out;

}

/** A roof with one ridge along a ring or a line that turns: a side to either hand, hips on the one and valleys on the other. */
export const ridgedAlong = ( line: ReadonlyArray<{ from: Vec; to: Vec }>, out: number, rise: number, rafter: number, { closed = true, cover = LAID }: { closed?: boolean; cover?: number } = {} ): Roof[] => saddled( line, { out, rise, closed } ).map( ( sides ) => ( { sides, closing: 'gables', purlins: [ - out + 0.9, - out / 2, 0 ], rafter, thick: rafter + cover } ) );

/** The round house of a clan: a thick wall outside with one gate and small windows high up, rooms of wood against it round a court, a gallery before them on every storey but the first, one roof over all of it. */
export function roundHouse( n: number, radius: number, storeys: number, { deep = 4.2, storey = 2.7, gallery = 1.1, thick = 1.1 }: { deep?: number; storey?: number; gallery?: number; thick?: number } = {} ): Skeleton {

	const out = bones(), turn = Math.PI / n, ring = ( r: number ) => ringOf( n, 2 * r * Math.sin( turn ) ), high = storeys * storey + 0.5, whole = 2 * Math.PI * ( radius - thick / 2 ), h = smallHouse( 2.4, 1 ), inner = radius - thick - deep, posts = ring( inner ), edge = ring( inner - gallery ), outer = ring( radius - thick );
	const windows = Array.from( { length: n }, ( _, i ) => ( { at: ( i + 0.5 ) / n * whole, wide: 0.6, foot: ( storeys - 1 ) * storey + 0.9, head: ( storeys - 1 ) * storey + 1.8, ring: 0.12 } ) ), gate = { at: whole / 4, wide: 1.9, foot: 0, head: 2, rise: 0.95, ring: 0.3 };
	out.walls.push( { ...roundRun( [ 0, 0 ], radius - thick / 2, { thick, head: level( whole, high ), holes: [ gate, ...windows.filter( ( w ) => Math.abs( w.at - gate.at ) > 1.4 || storeys > 2 ) ] } ), as: 'wall', of: 'rammed', out: [ 0, 0, 1 ] } );
	for ( let k = 0; k < storeys; k ++ ) {

		const foot = k * storey, tall = storey - ( k < storeys - 1 ? 0.14 : - 0.35 );
		if ( k ) {

			out.floors.push( { as: 'floor', corners: outer, holes: [ [ ...edge ].reverse() ], top: foot, thick: 0.14, way: [ 1, 0, 0 ] } );
			out.rails.push( railAt( widened( edge, 0.08 ), foot, 0.95, { closed: true } ) );

		}
		posts.forEach( ( [ x, z ], i ) => {

			const [ u, v ] = posts[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ), way: Vec = [ ( u - x ) / l, 0, ( v - z ) / l ], inward: Vec = [ way[ 2 ], 0, - way[ 0 ] ], radiusOf = 0.085, front = i === 0 && k === 0;
			out.posts.push( { foot: [ x, foot, z ], head: [ x, foot + tall, z ], radius: radiusOf, corner: false } );
			out.bars.push( { as: 'tie', from: [ x, foot + tall - 0.09, z ], to: [ u, foot + tall - 0.09, v ], high: 0.18, wide: 0.12 } );
			// (one walks round from left to right as seen from the court)
			out.bays.push( { fill: front ? 'open' : i % 2 ? 'window' : 'leaves', from: [ u, foot, v ], to: [ x, foot, z ], high: tall - 0.18, out: inward, post: radiusOf, sill: 0.85 } );
			if ( k ) { const [ p, q ] = edge[ i ]; out.posts.push( { foot: [ p + ( x - p ) * 0.08, foot - 0.3, q + ( z - q ) * 0.08 ], head: [ p + ( x - p ) * 0.08, foot + tall + ( k === storeys - 1 ? 0.1 : 0 ), q + ( z - q ) * 0.08 ], radius: 0.06, corner: false } ); }

		} );

	}
	// ---- one roof round all of it: its ridge a ring, a side out over the wall and one in over the gallery
	const middle = ( radius + inner - gallery ) / 2, reach = ( radius - inner + gallery ) / 2 + 1.3, crown = ring( middle ), rise = 0.52 * reach, y = high + 0.52 * ( reach - 1.3 ) + 0.1;
	const line = crown.map( ( [ x, z ], i ): { from: Vec; to: Vec } => { const [ u, v ] = crown[ ( i + 1 ) % n ]; return { from: [ x, y, z ], to: [ u, y, v ] }; } );
	out.roofs.push( ...ridgedAlong( line, reach, rise, h.rafter ) );
	return together( out, bones( terraced( ring( radius + 0.6 ), [ { high: 0.3, out: 0 } ] ) ) );

}
