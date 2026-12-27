// Churches of the centuries of plaster and curves: a front of two storeys as a temple's gable set on another, great
// scrolls where the upper is narrower, a dome on a drum with a lantern over the crossing, towers beside the front
// if there are any.
//
// A front is told by its order, by how wide and how high each storey is and by where its flat columns stand; it is
// a wall whose middle steps forward, so the same words serve a quiet front in Rome and a yellow one in the north.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, ORDERS, type Order, type Skeleton, bones, box, carried, drum, entablature, loadHigh, moveOut, pieces, pilastered, raked, roofed, sideOf, stepsUp, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { runsOn } from './Palaces.ts';

const { corinthian, ionic } = ORDERS;
/** One storey of a front: how wide and high it is, how thick a flat column of its order; where those stand, from the middle to the right ( the left is the same ); how wide its middle part is and how far that stands forward; what opens in it. */
export interface FrontStorey { wide: number; high: number; order?: Order; /** no columns and no entablature, only a string at its head: a step between two storeys that have them */ plain?: boolean; d: number; pedestal?: number; at: readonly number[]; middle: number; forward: number; opens?: ReadonlyArray<{ as: string; at: number; wide: number; high: number; foot?: number; arch?: 'arc'; rise?: number }> }
export interface ChurchFront { storeys: readonly FrontStorey[]; thick: number; /** the gable's rise for each metre */ slope: number; /** the scrolls beside the upper storey: how wide, how high */ scroll: readonly [ number, number ]; of?: string; shield?: number }

/** The line of a front whose middle stands forward, its back `thick` behind. */
const stepped = ( { wide, middle, forward }: FrontStorey, z: number, thick: number ): Corner[] => [ [ - wide / 2, z ], [ - middle / 2, z ], [ - middle / 2, z + forward ], [ middle / 2, z + forward ], [ middle / 2, z ], [ wide / 2, z ], [ wide / 2, z - thick ], [ - wide / 2, z - thick ] ];
/** The front alone, its face at a depth. */
export function churchFront( { storeys, thick, slope, scroll, of = 'front', shield }: ChurchFront, z = 0, foot = 0 ): Skeleton {

	const all: Skeleton[] = [];
	let y = foot, last: FrontStorey | undefined;
	for ( const st of storeys ) {

		if ( st.plain ) { const on = stepped( st, z, thick ); all.push( carried( { on, of, thick: Math.min( thick / 2 - 0.05, 0.8 ), storeys: [ { high: st.high } ] }, y ), bones( { bands: [ { of: 'string', on: runsOn( on, y + st.high - 0.34 ), at: 0, size: 2.6 } ] } ) ); y += st.high; last = st; continue; }
		const { wide, high, order = corinthian, d, pedestal = 0, at, opens = [] } = st, on = stepped( st, z, thick ), load = loadHigh( order, d ), column = high - load - pedestal, places = on.map( ( _, i ): number[] | null => { if ( ! [ 0, 2, 4 ].includes( i ) ) return null; const x0 = on[ i ][ 0 ], x1 = on[ i + 1 ][ 0 ]; return [ ...at.map( ( x ) => - x ), ...at ].filter( ( x ) => x > x0 && x < x1 ).map( ( x ) => x - x0 ).sort( ( p, q ) => p - q ); } );
		const holes = on.map( ( _, i ) => { if ( ! [ 0, 2, 4 ].includes( i ) ) return undefined; const x0 = on[ i ][ 0 ], x1 = on[ i + 1 ][ 0 ]; return opens.flatMap( ( { at: x, ...o } ) => ( x ? [ - x, x ] : [ 0 ] ).filter( ( v ) => v > x0 && v < x1 ).map( ( v ) => ( { ...o, at: v - x0, ring: 0, rests: 0.2 } ) ) ); } );
		all.push( carried( { on, of, thick: Math.min( thick / 2 - 0.05, 0.8 ), storeys: [ { high, opens: holes } ] }, y ), pilastered( on, places, order, { foot: y, high: column, d, pedestal, flat: 0.2 } ) );
		if ( last ) for ( const e of [ - 1, 1 ] ) all.push( pieces( e < 0 ? 'left scroll' : 'right scroll', [ [ [ e * ( wide / 2 + scroll[ 0 ] / 2 - 0.05 ), y, z - thick / 2 ], [ 0, 0, 1 ] ] ] ), pieces( 'front urn', [ [ [ e * ( last.wide / 2 - 0.9 ), y, z - thick / 2 ], [ 0, 0, 1 ] ] ] ) );
		y += high;
		last = st;

	}
	// ---- the gable on it: a wall, what climbs it, a cross
	const { wide, d, order = corinthian } = last!, rise = slope * wide / 2, zf = z;
	all.push( bones( { walls: [ { as: 'gable', of, from: [ - wide / 2, y - 0.02, zf - thick / 2 ], to: [ wide / 2, y - 0.02, zf - thick / 2 ], thick: thick - 0.3, out: [ 0, 0, 1 ], head: [ [ 0, 0.05 ], [ 0.9, 0.05 + 0.9 * slope + 0.3 ], [ wide / 2, rise + 0.35 ], [ wide - 0.9, 0.05 + 0.9 * slope + 0.3 ], [ wide, 0.05 ] ] } ] } ), bones( raked( order, [ - wide / 2, y, zf - 0.15 ], [ wide / 2, y, zf - 0.15 ], 0.9 * d, slope ) ), pieces( 'cross', [ [ [ 0, y + rise + 0.6 * d, zf - thick / 2 ], [ 0, 0, 1 ] ] ] ) );
	if ( shield ) all.push( pieces( 'great shield', [ [ [ 0, y + 0.42 * rise, zf - 0.05 ], [ 0, 0, 1 ] ] ], shield ) );

	return together( ...all );

}

export interface DomePlan { at: Corner; foot: number; sides: number; radius: number; drum: number; window?: readonly [ number, number ]; /** how much higher than half a ball it is */ rise: number; lantern: readonly [ radius: number, high: number ]; ribs?: number; of?: string; cover?: string; d?: number }
const ringOf = ( n: number, r: number, [ x, z ]: Corner ): Corner[] => Array.from( { length: n }, ( _, k ): Corner => { const t = ( k + 0.5 ) / n * 2 * Math.PI; return [ x - r * Math.sin( t ) / Math.cos( Math.PI / n ), z - r * Math.cos( t ) / Math.cos( Math.PI / n ) ]; } );
/** A dome on a drum: a ring of windows between flat columns, a shell with ribs, a lantern with its own small dome, a ball and a cross. */
export function lanternDome( { at, foot, sides, radius, drum: high, window, rise, lantern: [ r, tall ], ribs = 0, of = 'stucco', cover = 'dome', d = 0.6 }: DomePlan ): Skeleton {

	const on = ringOf( sides, radius, at ), long = sideOf( on, 0 ).long, load = loadHigh( ionic, d ), all: Skeleton[] = [ carried( { on, of, thick: 0.7, storeys: [ { high, opens: window ? on.map( () => [ { as: 'drum window', at: long / 2, wide: window[ 0 ], high: window[ 1 ] - window[ 0 ] / 2, foot: ( high - load - window[ 1 ] ) / 2, arch: 'arc', rise: window[ 0 ] / 2, ring: 0 } ] ) : [] } ] }, foot ), pilastered( on, on.map( () => [ 0.55 * d, long - 0.55 * d ] ), ionic, { foot, high: high - load, d, flat: 0.2 } ) ];
	const top = foot + high, R = radius - 0.15, H = R * rise, n = 16, end = Math.acos( Math.min( 1, r * 1.12 / R ) ), line = [ [ 0, R + 0.2 ] as Point, [ 0.35, R + 0.2 ] as Point, ...Array.from( { length: n + 1 }, ( _, k ): Point => { const t = end * k / n; return [ 0.35 + H * Math.sin( t ), R * Math.cos( t ) ]; } ) ], up = top + line[ line.length - 1 ][ 0 ];
	all.push( bones( { vessels: [ { as: 'shell', of: cover, at: [ at[ 0 ], top, at[ 1 ] ], axis: [ 0, 1, 0 ], line, course: 1.1, plate: 0.75, soft: 0.6 } ] } ) );
	for ( let k = 0; k < ribs; k ++ ) { const a = ( k + 0.5 ) / ribs * 2 * Math.PI, o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ]; for ( let q = 3; q < line.length; q ++ ) { const [ p, s ] = [ line[ q - 1 ], line[ q ] ], put = ( [ y, w ]: Point ): Vec => [ at[ 0 ] + o[ 0 ] * w, top + y, at[ 1 ] + o[ 2 ] * w ]; all.push( bones( { bars: [ { as: 'strut', of: 'dome rib', from: put( p ), to: put( s ), high: 0.34, wide: 0.42, off: [ o[ 0 ] * 0.7, 0.7, o[ 2 ] * 0.7 ] } ] } ) ); } }
	// ---- the lantern
	const eight = ringOf( 8, r, at ), side = sideOf( eight, 0 ).long;
	all.push( carried( { on: moveOut( eight, () => 0.3 ), of, thick: 0.4, storeys: [ { high: 0.5 } ] }, up - 0.25 ), carried( { on: eight, of, thick: 0.25, storeys: [ { high: tall, opens: eight.map( () => [ { as: 'lantern light', at: side / 2, wide: 0.52 * side, high: 0.55 * tall, foot: 0.12 * tall, arch: 'arc' as const, rise: 0.26 * side, ring: 0 } ] ) } ] }, up + 0.25 ), bones( entablature( ionic, runsOn( eight, up + 0.25 + tall ), 0.22 * r, { parts: [ 'cornice' ] } ) ), drum( { at: [ at[ 0 ], up + 0.35 + tall, at[ 1 ] ], radius: 1.18 * r, long: 0.1, head: [ 'dished', 1.05 ], course: 0.6, plate: 0.7, of: cover } ), pieces( 'ball and cross', [ [ [ at[ 0 ], up + 0.4 + tall + 1.2 * r, at[ 1 ] ], [ 0, 0, 1 ] ] ] ) );
	return together( ...all );

}

/** The quiet kind: a front of two storeys with scrolls, a long nave with chapels lower on both sides, a low dome behind. */
export function scrollChurch(): Skeleton {

	const lower: FrontStorey = { wide: 33.5, high: 17.2, d: 1.2, pedestal: 2, at: [ 4.7, 6.5, 9.9, 11.6, 15, 16 ], middle: 15, forward: 0.8, opens: [ { as: 'great portal', at: 0, wide: 3.3, high: 7, foot: 0.75 }, { as: 'side portal', at: 13.3, wide: 1.9, high: 4.6, foot: 0.75 }, { as: 'niche', at: 8.2, wide: 1.5, high: 3.2, foot: 5.6, arch: 'arc', rise: 0.75 } ] };
	const step: FrontStorey = { wide: 32.8, high: 2.1, plain: true, d: 1, at: [], middle: 14.6, forward: 0.5 };
	const upper: FrontStorey = { wide: 19.6, high: 12.9, d: 0.98, pedestal: 0.9, at: [ 3.5, 4.9, 7.6, 9.1 ], middle: 11.6, forward: 0.5, opens: [ { as: 'great window', at: 0, wide: 2.3, high: 4, foot: 3.3, arch: 'arc', rise: 1.15 }, { as: 'niche', at: 6.25, wide: 1.4, high: 3, foot: 3.6, arch: 'arc', rise: 0.7 } ] };
	const z = 34, nave = 20, long = 62, eaves = 27;
	return together( churchFront( { storeys: [ lower, step, upper ], thick: 2, slope: 0.4, scroll: [ 6.4, 9.6 ], shield: 0.8 }, z ), stepsUp( [ 0, 0.75, z + 2.4 ], [ 0, 0, 1 ], { wide: 34, high: 0.75, count: 5, tread: 0.4 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: box( 36, 3.4, [ 0, z + 0.7 ] ), holes: [], top: 0.75, thick: 0.75, way: [ 1, 0, 0 ] } ] } ), pieces( 'shield', [ [ [ 0, 12.3, z + 0.95 ], [ 0, 0, 1 ] ] ], 2 ), pieces( 'figure', [ - 8.2, 8.2 ].map( ( x ) => [ [ x, 5.7, z - 0.2 ], [ 0, 0, 1 ] ] as const ), 1.35 ),
		carried( { on: box( 31, long - 12, [ 0, z - 2 - ( long - 12 ) / 2 ] ), of: 'plain', thick: 1, storeys: [ { high: 14.5 } ] } ), roofed( box( 31, long - 12, [ 0, z - 2 - ( long - 12 ) / 2 ] ), 14.5, { closing: { as: 'hips' }, pitch: 14, eave: 0.4, rafter: 0.2, cover: 0.12 } ),
		carried( { on: box( nave, long, [ 0, z - 2 - long / 2 ] ), of: [ null, 'plain', 'plain', 'plain' ], thick: 1, storeys: [ { high: eaves, opens: [ [], [ 6, 15, 24 ].map( ( a ) => ( { as: 'plain window', at: a, wide: 2.4, high: 2.6, foot: 18.5, arch: 'arc' as const, rise: 1.2, ring: 0.3 } ) ), [], [ long - 6, long - 15, long - 24 ].map( ( a ) => ( { as: 'plain window', at: a, wide: 2.4, high: 2.6, foot: 18.5, arch: 'arc' as const, rise: 1.2, ring: 0.3 } ) ) ] } ], roof: { closing: { as: 'gables', over: 0 }, pitch: 20, eave: 0.6, rafter: 0.25, cover: 0.12, toward: true } } ),
		lanternDome( { at: [ 0, z - 46 ], foot: eaves - 1, sides: 8, radius: 10, drum: 7.5, window: [ 2, 3.6 ], rise: 0.72, lantern: [ 1.7, 3.2 ], ribs: 8, of: 'plain', cover: 'dome', d: 0.7 } ) );

}

/** A tower beside a front: storeys with flat columns at their corners, the last with its corners cut off and scrolls in their place, a small swelling dome, a lantern, a ball. */
export function churchTower( [ x, z ]: Corner, { wide, storeys, bell }: { wide: number; storeys: readonly number[]; bell: number } ): Skeleton {

	const all: Skeleton[] = [], on = box( wide, wide, [ x, z ] );
	let y = 0, n = 0;
	storeys.forEach( ( high, k ) => {

		// ( a low one between two others has no columns )
		if ( high < 5 ) { all.push( carried( { on, of: 'stucco', thick: 0.9, storeys: [ { high } ] }, y ), bones( { bands: [ { of: 'string', on: runsOn( on, y + high - 0.34 ), at: 0, size: 2.6 } ] } ) ); y += high; return; }
		const d = 1.15 - 0.1 * n, order = n % 2 ? corinthian : ionic, load = loadHigh( order, d, 0.8 ), at = [ 0.85, 2.3, wide - 2.3, wide - 0.85 ], w = n ? 1.7 : 2, last = k === storeys.length - 1, foot = n ? 0.7 : ( high - load ) * 0.42;
		all.push( carried( { on, of: 'stucco', thick: 0.9, storeys: [ { high, opens: on.map( () => [ { as: 'tower window', at: wide / 2, wide: w, high: n ? 3.4 : 2.6, foot, ...n ? { arch: 'arc' as const, rise: w / 2 } : {}, ring: 0 }, ...n ? [] : [ { as: 'side portal', at: wide / 2, wide: 1.5, high: 2.9, foot: 0, ring: 0 } ] ] ) } ] }, y ), pilastered( on, on.map( () => at ), order, { foot: y, high: high - load, d, load: 0.8, flat: 0.2 } ) );
		// ( the last has a clock on each side and a bow over it, cut out of what climbs there )
		if ( last ) for ( let i = 0; i < 4; i ++ ) { const s = sideOf( on, i ); all.push( pieces( 'clock', [ [ s.put( wide / 2, 0.08, y + 6.9 ), s.out ] ], 1.9 ), bones( raked( order, s.put( 0, 0, y + high ), s.put( wide, 0, y + high ), 0.6 * d, 0.34 ), ), bones( { walls: [ { as: 'gable', of: 'stucco', from: s.put( 0, - 0.35, y + high - 0.02 ), to: s.put( wide, - 0.35, y + high - 0.02 ), thick: 0.6, out: s.out, head: [ [ 0, 0.05 ], [ 0.6, 0.42 ], [ wide / 2, 0.17 * wide + 0.2 ], [ wide - 0.6, 0.42 ], [ wide, 0.05 ] ] } ] } ) ); }
		y += high;
		n ++;

	} );
	// ---- the bells' storey, on a step that clears the bows; vases on that at the tower's corners
	const step = box( wide - 1.5, wide - 1.5, [ x, z ] ), low = 0.17 * wide + 0.5;
	all.push( carried( { on: step, of: 'stucco', thick: 0.7, storeys: [ { high: low } ] }, y ), bones( { bands: [ { of: 'string', on: runsOn( step, y + low - 0.3 ), at: 0, size: 2.2 } ], floors: [ { as: 'floor', of: 'pavement', corners: step, holes: [], top: y + low, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) );
	y += low;
	all.push( pieces( 'front urn', step.map( ( [ a, b ] ) => [ [ a + 0.75 * Math.sign( x - a ), y, b + 0.75 * Math.sign( z - b ) ], [ 0, 0, 1 ] ] as const ), 0.95 ) );
	const h = 0.33 * wide, cut = 0.57 * h, eight: Corner[] = [ [ - h + cut, h ], [ h - cut, h ], [ h, h - cut ], [ h, - h + cut ], [ h - cut, - h ], [ - h + cut, - h ], [ - h, - h + cut ], [ - h, h - cut ] ].map( ( [ a, b ] ): Corner => [ x + a, z + b ] ), d = 0.62, load = loadHigh( corinthian, d ), long = 2 * ( h - cut );
	all.push( carried( { on: eight, of: 'stucco', thick: 0.7, storeys: [ { high: bell, opens: eight.map( ( _, i ) => i % 2 ? [] : [ { as: 'bell opening', at: long / 2, wide: 1.9, high: bell * 0.45, foot: 1.3, arch: 'arc' as const, rise: 0.95, ring: 0 } ] ) } ] }, y ), pilastered( eight, eight.map( ( _, i ) => i % 2 ? null : [ 0.45, long - 0.45 ] ), corinthian, { foot: y, high: bell - load, d, flat: 0.2 } ) );
	// ( scrolls roll out from its corners all round, smaller ones over them )
	for ( const [ a, b ] of eight ) for ( const [ up, size, far ] of [ [ 0, 1, 1.3 ], [ 0.52 * bell, 0.5, 0.62 ] ] ) { const l = Math.hypot( a - x, b - z ), o: Vec = [ ( a - x ) / l, 0, ( b - z ) / l ]; all.push( pieces( 'tower scroll', [ [ [ a + far * o[ 0 ], y + up, b + far * o[ 2 ] ], [ - o[ 2 ], 0, o[ 0 ] ] ] ], size ) ); }
	y += bell;
	const R = h * 0.98, line: Point[] = [ [ 0, R + 0.25 ], [ 0.25, R + 0.25 ], [ 0.3, R * 0.98 ], [ 1.1, R * 1.03 ], [ 2, R * 0.93 ], [ 2.9, R * 0.7 ], [ 3.6, R * 0.42 ], [ 4, 0.34 * R ] ], r = 0.3 * R;
	all.push( bones( { vessels: [ { as: 'shell', of: 'dome', at: [ x, y, z ], axis: [ 0, 1, 0 ], line, course: 0.7, plate: 0.75, soft: 0.5 } ] } ), carried( { on: ringOf( 8, r, [ x, z ] ), of: 'dark lantern', thick: 0.12, storeys: [ { high: 2.1, opens: Array.from( { length: 8 }, () => [ { as: 'lantern light', at: 0.414 * r, wide: 0.5 * r, high: 1.2, foot: 0.3, arch: 'arc' as const, rise: 0.25 * r, ring: 0 } ] ) } ] }, y + 3.95 ), drum( { at: [ x, y + 6, z ], radius: 1.3 * r, long: 0.08, head: [ 'dished', 1.05 ], course: 0.5, plate: 0.6, of: 'dome' } ), pieces( 'ball and cross', [ [ [ x, y + 6 + 1.4 * r, z ], [ 0, 0, 1 ] ] ] ) );
	return together( ...all );

}
/** The yellow kind of the north: the front between two towers that go up past it, a high dome behind. */
export function towerChurch(): Skeleton {

	const lower: FrontStorey = { wide: 33, high: 17.4, order: ionic, d: 1.3, pedestal: 2.6, at: [ 4.3, 6.1, 10.6, 12.2, 15.6 ], middle: 23.4, forward: 0.9, opens: [ { as: 'great portal', at: 0, wide: 3.4, high: 6.2, foot: 0.6 }, { as: 'side portal', at: 13.9, wide: 1.9, high: 4, foot: 0.6 }, { as: 'niche', at: 8.35, wide: 1.8, high: 3.2, foot: 6.6, arch: 'arc', rise: 0.9 }, { as: 'blind window', at: 13.9, wide: 2, high: 3, foot: 7 } ] };
	const step: FrontStorey = { wide: 33, high: 3.1, plain: true, d: 1, at: [], middle: 23.4, forward: 0.8 };
	const upper: FrontStorey = { wide: 25, high: 13.2, d: 1.05, pedestal: 0.75, at: [ 4.3, 6.1, 10.4, 11.9 ], middle: 13.4, forward: 0.6, opens: [ { as: 'great window', at: 0, wide: 3.3, high: 6.2, foot: 0.9 }, { as: 'niche', at: 8.3, wide: 1.6, high: 2.9, foot: 2.6, arch: 'arc', rise: 0.8 } ] };
	const z = 36, nave = 22, long = 68, eaves = 31, tower = 10.6;
	return together( churchFront( { storeys: [ lower, step, upper ], thick: 2, slope: 0.42, scroll: [ 3.6, 8.4 ], shield: 1.5 }, z ), stepsUp( [ 0, 0.6, z + 2.6 ], [ 0, 0, 1 ], { wide: 32, high: 0.6, count: 4, tread: 0.4 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: box( 33, 3.2, [ 0, z + 1 ] ), holes: [], top: 0.6, thick: 0.6, way: [ 1, 0, 0 ] } ] } ), pieces( 'figure', [ - 8.35, 8.35 ].map( ( x ) => [ [ x, 6.7, z + 0.6 ], [ 0, 0, 1 ] ] as const ), 1.45 ), pieces( 'figure', [ - 8.3, 8.3 ].map( ( x ) => [ [ x, 23.2, z - 0.25 ], [ 0, 0, 1 ] ] as const ), 1.1 ),
		...[ - 1, 1 ].map( ( e ) => churchTower( [ e * ( 16.5 + tower / 2 ), z - tower / 2 - 0.3 ], { wide: tower, storeys: [ 17.4, 3.1, 11.4, 11.4 ], bell: 7.6 } ) ),
		carried( { on: box( nave, long, [ 0, z - 2 - long / 2 ] ), of: [ null, 'stucco', 'stucco', 'stucco' ], thick: 1, storeys: [ { high: eaves, opens: [ [], [ 14, 23, 32 ].map( ( a ) => ( { as: 'plain window', at: a, wide: 2.6, high: 3, foot: 19, arch: 'arc' as const, rise: 1.3, ring: 0 } ) ), [], [] ] } ], roof: { closing: { as: 'gables', over: 0 }, pitch: 32, eave: 0.6, rafter: 0.25, cover: 0.1, toward: true } } ),
		carried( { on: box( 40, 30, [ 0, z - 46 ] ), of: 'stucco', thick: 1, storeys: [ { high: 17 } ], roof: { closing: { as: 'hips' }, pitch: 26, eave: 0.6, rafter: 0.25, cover: 0.1 } } ),
		lanternDome( { at: [ 0, z - 46 ], foot: eaves + 1, sides: 16, radius: 9.6, drum: 11, window: [ 1.7, 5 ], rise: 1.15, lantern: [ 2, 5 ], ribs: 16, d: 0.75 } ) );

}
