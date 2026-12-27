// What is built of masonry through and through in old China: the gate in a city's wall, a bridge, dwellings cut
// into a cliff, the round house of a clan.
//
// All of them are walls with arches in them, barrels behind the arches, and something laid on the top. A hall can
// stand on any of them.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bay, type Corner, type Hole, type Rail, type Roof, type Skeleton, type Wall, bones, frameOf, moved, rectangle, ringOf, roundRun, saddled, terraced, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { LAID, smallHouse } from './Frames.ts';
import { freeWall, railAt } from './Gates.ts';
import { all, gallery } from './Houses.ts';
import { tower } from './Storeys.ts';

const level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ], sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** Walls round an outline, their faces in it, each with what it leaves open. */
function body( corners: readonly Corner[], high: number, thick: number, of: string, holes: ( side: number, long: number ) => Wall[ 'holes' ] = () => undefined, foot = 0 ): Wall[] {

	const at = widened( corners, - thick / 2 );
	return at.map( ( [ x, z ], i ): Wall => { const [ u, v ] = at[ ( i + 1 ) % at.length ], l = Math.hypot( u - x, v - z ); return { as: 'wall', of, from: [ x, foot, z ], to: [ u, foot, v ], thick, head: level( l, high ), out: [ - ( v - z ) / l, 0, ( u - x ) / l ], holes: holes( i, l ) }; } );

}

export interface Passage { /** how far from the middle, how wide, how high in its middle */ at: number; wide: number; high: number }
/** A block of masonry with passages through it, teeth along its front and its sides and a low wall behind, or a low wall all round, which may have a roof of its own; a hall on it, if there is one. `lean`: how much further out its foot is than its head. */
export function cityGate( long: number, deep: number, high: number, { passages = [ { at: 0, wide: 4.2, high: 5 } ], hall, edge = 'teeth' }: { passages?: readonly Passage[]; hall?: Skeleton; edge?: 'teeth' | 'plain' | 'roofed' } = {} ): Skeleton {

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
	if ( edge === 'teeth' ) out.rails.push( railAt( [ d, a, b, c ], high, 1.75, { as: 'battlement', of: 'base' } ), railAt( [ c, d ], high, 0.95, { as: 'parapet', of: 'base' } ) );
	else if ( edge === 'plain' ) out.rails.push( railAt( [ a, b, c, d ], high, 1.05, { as: 'parapet', of: 'base', closed: true } ) );
	else out.walls.push( ...[ a, b, c, d ].map( ( from, i ) => freeWall( from, [ b, c, d, a ][ i ], 1.15, { thick: 0.42, foot: high, of: 'edge' } ) ) );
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

/** A house with more openings in some of its walls: `openings` gets each wall and how long it is, and says none where the wall stays as it is. */
export function pierced( house: Skeleton, openings: ( wall: Wall, long: number ) => readonly Opened[] ): Skeleton {

	const all = house.walls.map( ( wall ) => { const some = openings( wall, Math.hypot( wall.to[ 0 ] - wall.from[ 0 ], wall.to[ 2 ] - wall.from[ 2 ] ) ); return some.length ? opened( wall, some ) : { walls: [ wall ], bays: [] }; } );
	return { ...house, walls: all.flatMap( ( one ) => one.walls ), bays: [ ...house.bays, ...all.flatMap( ( one ) => one.bays ) ] };

}

/** A bridge whose road goes over it in one shallow curve, on so many arches. `flat`: how high each is, a share of half its width; `shoulders`: so many small arches stand on the great one's back on either side, so that high water goes through them; `low`: how high the road is at its ends, on the banks; `stands`: how high the piers are up to where the arches begin. */
export function roadBridge( spans: readonly number[], { wide = 6, flat = 0.4, over = 0.45, pier = 1.2, beyond = 5, low: said, shoulders = 0, rail = 1.05, stands: SPRING = 0.4 }: { stands?: number; wide?: number; flat?: number; over?: number; pier?: number; beyond?: number; low?: number; shoulders?: number; rail?: number } = {} ): Skeleton {

	const THICK = 0.5, ring = 0.36 + 0.018 * Math.max( ...spans ), length = sum( spans ) + pier * ( spans.length - 1 ), half = length / 2 + beyond, low = said ?? ( spans.length > 1 ? 0.96 : 0.55 ) * ( SPRING + spans[ 0 ] / 2 * flat + ring + over ), out = bones(), arches: Array<{ x: number; wide: number; spring: number; rise: number; ring: number }> = [];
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

/** A bridge with a roof over it: piers of stone in the water, trunks laid on them that reach out one layer over the other, a covered walk from bank to bank, and a tower over each pier. `spans`: how far it is from one pier to the next, the banks counted; `eaves`: how many roofs a tower has. */
export function coveredBridge( spans: readonly number[], { wide = 3.4, high = 5, pier = 2.2, eaves = 3 }: { wide?: number; high?: number; pier?: number; eaves?: number } = {} ): Skeleton {

	const n = spans.length + 1, long = sum( spans ) + pier * n, LOG = 0.3, LAYERS = 3, STOREY = 1.05, broad = wide + 1.9, deck = high + LAYERS * LOG + 0.2, out = bones(), parts: Skeleton[] = [], count = Math.round( long / 3 ), at: number[] = [];
	let x = - long / 2 + pier / 2;
	for ( let i = 0; i < n; i ++ ) { at.push( x ); x += ( spans[ i ] ?? 0 ) + pier; }
	for ( const p of at ) {

		// (a pier has an edge to the stream on both sides)
		const h = pier / 2, z = wide / 2 + 0.5;
		out.walls.push( ...body( [ [ p - h, z ], [ p, z + 0.9 * h ], [ p + h, z ], [ p + h, - z ], [ p, - z - 0.9 * h ], [ p - h, - z ] ], high, 0.6, 'bridge' ) );
		for ( let k = 0; k < LAYERS; k ++ ) { const far = h + 0.2 + 0.75 * ( k + 1 ), y = high + ( k + 0.5 ) * LOG; for ( let j = 0; j < 6; j ++ ) { const c = ( j - 2.5 ) * wide / 6; out.bars.push( { as: 'beam', from: [ Math.max( - long / 2, p - far ), y, c ], to: [ Math.min( long / 2, p + far ), y, c ], high: LOG - 0.02, wide: LOG - 0.02 } ); } }

	}
	out.floors.push( { as: 'floor', corners: rectangle( long, wide + 0.3 ), holes: [], top: deck, thick: 0.2, way: [ 1, 0, 0 ] } );
	// (the walk runs through under the towers, which stand on posts of their own outside it, on boards that lie on the ends of beams)
	for ( const p of at ) for ( const e of [ - 1, 1 ] ) {

		const z = wide / 2 + 0.15, far = broad / 2 + 0.3, h = broad / 2 + 0.3;
		out.floors.push( { as: 'floor', corners: ( e > 0 ? [ [ p - h, far ], [ p + h, far ], [ p + h, z ], [ p - h, z ] ] : [ [ p - h, - z ], [ p + h, - z ], [ p + h, - far ], [ p - h, - far ] ] ) as Corner[], holes: [], top: deck, thick: 0.1, way: [ 1, 0, 0 ] } );
		out.rails.push( railAt( e > 0 ? [ [ p - h + 0.05, z ], [ p - h + 0.05, far - 0.05 ], [ p + h - 0.05, far - 0.05 ], [ p + h - 0.05, z ] ] : [ [ p + h - 0.05, - z ], [ p + h - 0.05, 0.05 - far ], [ p - h + 0.05, 0.05 - far ], [ p - h + 0.05, - z ] ], deck, 0.9 ) );
		for ( const x of [ - 1, 0, 1 ] ) out.bars.push( { as: 'beam', from: [ p + x * ( broad / 2 ), deck - 0.21, 0 ], to: [ p + x * ( broad / 2 ), deck - 0.21, e * ( far - 0.05 ) ], high: 0.2, wide: 0.16 } );

	}
	const walk = gallery( count, { bay: long / count, deep: wide } );
	parts.push( frameOf( { ...walk, floor: { high: 0, out: 0, bare: true }, fills: [ all( count, 'seat' ), [ 'open' ], all( count, 'seat' ), [ 'open' ] ] }, deck ) );
	const roof = parts[ 0 ].roofs[ 0 ], ridge = Math.max( ...roof.sides.map( ( s ) => s.at[ 1 ] + s.rise[ s.rise.length - 1 ][ 1 ] ) );
	for ( const p of at ) {

		const { grounds: _grounds, steps: _steps, ...over } = tower( 4, broad, eaves, { high: STOREY, lower: 0.96, narrower: 0.78, spire: 0.9, eave: 0.95, fill: 'wall' } ), foot = ridge - deck - 1.4 - STOREY;
		parts.push( moved( { ...bones(), ...over, posts: over.posts.map( ( q ) => q.foot[ 1 ] < 1.3 ? { ...q, foot: [ q.foot[ 0 ], - foot, q.foot[ 2 ] ] } : q ) }, [ p, deck + foot, 0 ] ) );

	}
	return together( out, ...parts );

}

/** A wall that goes over the hills: from place to place along a line, `high` over the ground there, a road of brick on it that turns into steps where it is steep, teeth toward the one side and a low wall toward the other. `line`: the ground under its middle, the enemy on the hand of its way × up. */
export function rampart( line: readonly Vec[], { high = 5.5, wide = 5, teeth = 1.6 }: { high?: number; wide?: number; teeth?: number } = {} ): Skeleton {

	const out = bones(), n = line.length - 1, THICK = 0.7, way = ( i: number ): Corner => { const [ a, b ] = [ line[ i ], line[ i + 1 ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); return [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 2 ] - a[ 2 ] ) / l ]; };
	/** a place so far to the outer side of a corner of the line, where both of the walls meet that turn there */
	const beside = ( i: number, by: number ): Corner => { const [ a, b ] = way( Math.max( 0, i - 1 ) ), [ c, d ] = way( Math.min( n - 1, i ) ), k = by / ( 1 + a * c + b * d ); return [ line[ i ][ 0 ] - ( b + d ) * k, line[ i ][ 2 ] + ( a + c ) * k ]; };
	/** how much longer a wall is at a corner, so that the wedge on the outer side of the turn is shut */
	const more = ( i: number ): number => { if ( i < 1 || i > n - 1 ) return 0; const [ a, b ] = way( i - 1 ), [ c, d ] = way( i ); return THICK / 2 * Math.abs( a * d - b * c ) / ( 1 + a * c + b * d ); };
	for ( let i = 0; i < n; i ++ ) {

		const [ a, b ] = [ line[ i ], line[ i + 1 ] ], low = Math.min( a[ 1 ], b[ 1 ] ) - 0.6, top = [ a[ 1 ] + high, b[ 1 ] + high ], [ u, v ] = way( i ), flat = Math.abs( b[ 1 ] - a[ 1 ] ) < 0.05;
		for ( const e of [ 1, - 1 ] ) {

			const [ g, h ] = [ more( i ), more( i + 1 ) ], [ p0, q0 ] = [ beside( i, e * ( wide - THICK ) / 2 ), beside( i + 1, e * ( wide - THICK ) / 2 ) ], p: Corner = [ p0[ 0 ] - u * g, p0[ 1 ] - v * g ], q: Corner = [ q0[ 0 ] + u * h, q0[ 1 ] + v * h ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), up = [ [ 0, top[ 0 ] - low ], [ l, top[ 1 ] - low ] ] as const;
			out.walls.push( e > 0 ? { as: 'wall', of: 'base', from: [ p[ 0 ], low, p[ 1 ] ], to: [ q[ 0 ], low, q[ 1 ] ], thick: THICK, head: up, out: [ - v, 0, u ] } : { as: 'wall', of: 'base', from: [ q[ 0 ], low, q[ 1 ] ], to: [ p[ 0 ], low, p[ 1 ] ], thick: THICK, head: [ [ 0, up[ 1 ][ 1 ] ], [ l, up[ 0 ][ 1 ] ] ], out: [ v, 0, - u ] } );
			// (what one hides behind goes up by steps, one tooth to each)
			const [ s, t ] = [ beside( i, e * ( wide / 2 - 0.21 ) ), beside( i + 1, e * ( wide / 2 - 0.21 ) ) ], m = flat ? 1 : Math.max( 1, Math.round( Math.hypot( t[ 0 ] - s[ 0 ], t[ 1 ] - s[ 1 ] ) / 1.77 ) ), as: Rail[ 'as' ] = e > 0 ? 'battlement' : 'parapet';
			for ( let k = 0; k < m; k ++ ) { const on = ( f: number, y: number ): Vec => [ s[ 0 ] + ( t[ 0 ] - s[ 0 ] ) * f, y, s[ 1 ] + ( t[ 1 ] - s[ 1 ] ) * f ], y0 = top[ 0 ] + ( top[ 1 ] - top[ 0 ] ) * k / m, y1 = top[ 0 ] + ( top[ 1 ] - top[ 0 ] ) * ( k + 1 ) / m, foot = Math.min( y0, y1 ), one = [ on( k / m, foot ), on( ( k + 1 ) / m, foot ) ]; out.rails.push( { as, of: 'base', line: e > 0 ? one : one.reverse(), high: ( e > 0 ? teeth : 0.8 ) + Math.abs( y1 - y0 ) } ); }

		}
		const inner = wide / 2 - 0.3, ring = [ beside( i, inner ), beside( i + 1, inner ), beside( i + 1, - inner ), beside( i, - inner ) ];
		if ( flat ) out.floors.push( { as: 'roof', of: 'base', corners: ring, holes: [], top: top[ 0 ], thick: 0.2, way: [ v, 0, - u ] } );
		else {

			// (from its upper end down, between two sloping stones)
			const climbs = b[ 1 ] > a[ 1 ], up = climbs ? b : a, rise = Math.abs( b[ 1 ] - a[ 1 ] ), count = Math.max( 2, Math.round( rise / 0.2 ) ), k = climbs ? - 1 : 1;
			out.steps.push( { at: [ up[ 0 ], up[ 1 ] + high, up[ 2 ] ], out: [ k * u, 0, k * v ], wide: 2 * inner - 0.54, high: rise, count, tread: Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) / ( count - 1 ) } );

		}

	}
	return out;

}

/** A tower in such a wall: a block one can pass through on its way, arched windows on the other sides, teeth all round, and a hut for the watch on the top. */
export function watchTower( side: number, high: number, { hut = true, windows = 3, road = 0 }: { hut?: boolean; windows?: number; /** how high the wall's road comes to it */ road?: number } = {} ): Skeleton {

	const corners = rectangle( side, side ), RING = 0.24, sill = road + 1.1, rise = 0.45, out = bones( {
		walls: body( corners, high, 0.9, 'base', ( k, l ) => k % 2 ? [ { at: l / 2, wide: 1.1, foot: road, head: road + 1.7, rise: 0.55, ring: RING } ] : Array.from( { length: windows }, ( _, i ) => ( { at: l * ( i + 0.5 ) / windows, wide: 0.9, foot: sill, head: sill + 0.9, rise, ring: RING } ) ) ),
		floors: [ { as: 'roof', of: 'base', corners: widened( corners, - 0.3 ), holes: [], top: high, thick: 0.2, way: [ 1, 0, 0 ] } ],
		rails: [ railAt( widened( corners, - 0.21 ), high, 1.6, { as: 'battlement', of: 'base', closed: true } ) ],
	} );
	if ( ! hut ) return out;
	const plan = smallHouse( 2.4, 0.8 ), a = 0.55 * side, b = 0.4 * side;
	return together( out, frameOf( { ...plan, corners: rectangle( a, b ), bays: [ [ a / 3, a / 3, a / 3 ], [ b ], [ a / 3, a / 3, a / 3 ], [ b ] ], steps: [ [ b / 4, b / 8 ], [ b / 4, 0.18 * b ] ], eave: { out: 0.5 }, closing: { as: 'gables', over: plan.masonry.out + 0.05 }, floor: { high: 0.15, out: 0.4 }, fills: [ [ 'wall', 'leaves', 'wall' ], [ 'wall' ], all( 3, 'wall' ), [ 'wall' ] ], wall: plan.masonry }, high ) );

}

/** Dwellings side by side in a cliff, or behind a face of brick: a barrel each, its front closed as high as the arch: a door to one side, a window beside it, over both a lattice that fills the round. */
export function caves( count: number, { wide = 3.1, deep = 5, pier = 1.1, high = 5.2 }: { wide?: number; deep?: number; pier?: number; high?: number } = {} ): Skeleton {

	const each = wide + pier, long = count * each + pier, SPRING = 1.75, RING = 0.27, THICK = 0.6, out = bones(), at = Array.from( { length: count }, ( _, i ) => ( i - ( count - 1 ) / 2 ) * each ), rise = wide / 2;
	out.walls.push( { as: 'free', of: 'face', from: [ - long / 2, 0, - THICK / 2 ], to: [ long / 2, 0, - THICK / 2 ], thick: THICK, head: level( long, high ), out: [ 0, 0, 1 ], holes: at.map( ( x ) => ( { at: long / 2 + x, wide, foot: 0, head: SPRING, rise, ring: RING } ) ) } );
	at.forEach( ( x, i ) => {

		for ( const e of [ - 1, 1 ] ) out.walls.push( { as: 'wall', of: 'cave', from: [ x + e * ( wide / 2 + 0.15 ), 0, - THICK ], to: [ x + e * ( wide / 2 + 0.15 ), 0, - deep ], thick: 0.3, head: level( deep - THICK, SPRING ), out: [ - e, 0, 0 ] } );
		out.walls.push( { as: 'wall', of: 'cave', from: [ x - wide / 2 - 0.2, 0, - deep - 0.15 ], to: [ x + wide / 2 + 0.2, 0, - deep - 0.15 ], thick: 0.3, head: level( wide + 0.4, SPRING + rise + 0.2 ), out: [ 0, 0, 1 ] } );
		out.vaults.push( { of: 'cave', as: 'barrel', corners: [ [ x - wide / 2, - THICK ], [ x - wide / 2, - deep ], [ x + wide / 2, - deep ], [ x + wide / 2, - THICK ] ], spring: SPRING, rise, thick: RING } );
		// (what closes it is square, and stands behind the arch: its corners are not seen)
		const e = i % 2 ? - 1 : 1, u = wide / 2 + 0.06, z = - THICK - 0.09, door = x - e * ( u - 1.15 ), bay = ( fill: Bay[ 'fill' ], a: number, b: number, foot: number, high: number, sill = 0 ): Bay => ( { fill, from: [ Math.min( a, b ), foot, z ], to: [ Math.max( a, b ), foot, z ], high, out: [ 0, 0, 1 ], post: 0.05, sill } );
		out.posts.push( { foot: [ door, 0, z ], head: [ door, SPRING + 0.04, z ], radius: 0.06, corner: false } );
		out.bars.push( { as: 'tie', from: [ x - u, SPRING + 0.1, z ], to: [ x + u, SPRING + 0.1, z ], high: 0.14, wide: 0.12 } );
		out.bays.push( bay( 'leaves', x - e * u, door, 0, SPRING + 0.04 ), bay( 'window', door, x + e * u, 0, SPRING + 0.04, 0.8 ), bay( 'window', x - u, x + u, SPRING + 0.16, rise - 0.1 ) );

	} );
	return out;

}

/** A roof with one ridge along a ring or a line that turns: a side to either hand, hips on the one and valleys on the other. */
export const ridgedAlong = ( line: ReadonlyArray<{ from: Vec; to: Vec }>, out: number, rise: number, rafter: number, { closed = true, cover = LAID }: { closed?: boolean; cover?: number } = {} ): Roof[] => saddled( line, { out, rise, closed } ).map( ( sides ) => ( { sides, closing: 'gables', purlins: [ - out + 0.9, - out / 2, 0 ], rafter, thick: rafter + cover } ) );

/** The round house of a clan: a thick wall outside with one gate and small windows high up, rooms of wood against it round a court, a gallery before them on every storey but the first, one roof over all of it. */
export function roundHouse( n: number, radius: number, storeys: number, { deep = 4.2, storey = 2.7, gallery = 1.1, thick = 1.1, eave = 1.3 }: { eave?: number; deep?: number; storey?: number; gallery?: number; thick?: number } = {} ): Skeleton {

	const out = bones(), turn = Math.PI / n, ring = ( r: number ) => ringOf( n, 2 * r * Math.sin( turn ) ), high = storeys * storey + 0.5, whole = 2 * Math.PI * ( radius - thick / 2 ), h = smallHouse( 2.4, 1 ), inner = radius - thick - deep, posts = ring( inner ), edge = ring( inner - gallery ), outer = ring( radius - thick );
	// (the two lowest storeys, a kitchen and a barn, have none)
	const windows = Array.from( { length: Math.max( 1, storeys - 2 ) }, ( _, k ) => ( storeys - 1 - k ) * storey ).flatMap( ( y ) => Array.from( { length: n }, ( _, i ) => ( { at: ( i + 0.5 ) / n * whole, wide: 0.6, foot: y + 0.7, head: y + 1.6, ring: 0.12 } ) ) ), gate = { at: whole / 4, wide: 1.9, foot: 0, head: 2, rise: 0.95, ring: 0.3 };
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
	const middle = ( radius + inner - gallery ) / 2, reach = ( radius - inner + gallery ) / 2 + eave, crown = ring( middle ), rise = 0.52 * reach, y = high + 0.52 * ( reach - eave ) + 0.1;
	const line = crown.map( ( [ x, z ], i ): { from: Vec; to: Vec } => { const [ u, v ] = crown[ ( i + 1 ) % n ]; return { from: [ x, y, z ], to: [ u, y, v ] }; } );
	out.roofs.push( ...ridgedAlong( line, reach, rise, h.rafter ) );
	return together( out, bones( terraced( ring( radius + 0.6 ), [ { high: 0.3, out: 0 } ] ) ) );

}
