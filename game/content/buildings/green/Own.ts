// Two of our own. A street of ordinary houses a hundred years on: nobody tore it down, each owner added what he needed, a
// frame of timber before the front, a glasshouse on the roof, leaves that drink the sun, and the road became a brook with
// a garden. And a dwelling that nobody built: trees set in a ring, bent and tied while they were young until they grew
// into one another, with rooms woven between them.
//
// The front looks to z, x goes to the right, the ground is at 0.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type SoilBed, type Corner, type Opening, type Skeleton, type CreptStrand, blockOf, bones, box, curtained, insetBy, lotAt, pitchedOver, skeletonsTogether as together, within } from '../../../../packages/render/building.ts';
import { type Eye, type GreenPart, type GreenPlace, type Spread, bed, bow, curved, eyed, placeMoved, plant, strand } from './Place.ts';

const lot = ( a: number, b = 0, c = 0 ) => lotAt( [ a, b, c ], 8 ), TURN = 2 * Math.PI;
const thick = ( s: CreptStrand, r: ( t: number ) => number ): CreptStrand => ( { ...s, radius: s.line.map( ( _, i ) => r( i / ( s.line.length - 1 ) ) ) } );

// ---- a street, a hundred years on

/** What an owner has added: before the front a frame of decks, or one with a room of glass in it; on the roof a glasshouse, a meadow, trees, rows of vegetables. */
export interface OldHouse { wide: number; storeys: number; by: string; front: 'decks' | 'glass' | 'sills'; roof: 'glasshouse' | 'meadow' | 'trees' | 'food'; sun?: boolean }
export const STREET: readonly OldHouse[] = [
	{ wide: 7.6, storeys: 3, by: 'brick', front: 'decks', roof: 'glasshouse' },
	{ wide: 6.6, storeys: 4, by: 'cream', front: 'sills', roof: 'trees' },
	{ wide: 8.4, storeys: 3, by: 'red', front: 'glass', roof: 'food', sun: true },
	{ wide: 7, storeys: 4, by: 'white', front: 'decks', roof: 'meadow' },
	{ wide: 7.4, storeys: 3, by: 'cream', front: 'sills', roof: 'trees' },
	{ wide: 6.8, storeys: 3, by: 'brick', front: 'sills', roof: 'glasshouse' },
	{ wide: 8, storeys: 3, by: 'white', front: 'decks', roof: 'food', sun: true },
	{ wide: 6.6, storeys: 4, by: 'red', front: 'sills', roof: 'meadow' },
	{ wide: 7.6, storeys: 3, by: 'cream', front: 'glass', roof: 'trees' },
	{ wide: 7.2, storeys: 4, by: 'brick', front: 'decks', roof: 'glasshouse' },
];
const LOW = 3.4, STOREY = 2.95, DEEP = 9.5;
/** A leaf that drinks the sun: a blade of so many cells, hollow along its middle, on a stalk. */
function sunLeaf( at: Vec, long: number, turn: number, tilt: number ): Spread {

	const c = Math.cos( turn ), d = Math.sin( turn ), e = Math.cos( tilt ), f = Math.sin( tilt );
	return { of: 'sunleaf', thick: 0.02, net: Array.from( { length: 9 }, ( _, i ) => { const t = i / 8, w = long * 0.3 * Math.sin( Math.PI * Math.min( 1, 0.06 + t * 0.94 ) ) ** 0.75; return Array.from( { length: 7 }, ( _1, k ): Vec => { const u = ( k / 3 - 1 ) * w, x = long * t * e, y = long * t * f + 0.12 * long * Math.sin( Math.PI * t ) + 0.35 * Math.abs( u ); return [ at[ 0 ] + x * c - u * d, at[ 1 ] + y, at[ 2 ] - x * d - u * c ]; } ); } ) };

}
/** One of the houses, its front at z = 0. */
export function oldHouse( { wide: w, storeys, by, front, roof, sun }: OldHouse, k: number ): GreenPlace {

	const corners = box( w, DEEP, [ 0, - DEEP / 2 ] ), n = Math.max( 2, Math.round( w / 2.4 ) ), bay = w / n, top = LOW + ( storeys - 1 ) * STOREY, out = 1.9, beds: SoilBed[] = [], strands: CreptStrand[] = [], skins: Spread[] = [], timber = bones(), glass: Skeleton[] = [], door = Math.floor( n * lot( k, 1 ) );
	const body = blockOf( { corners, thick: 0.35, slab: 0.25, storeys: Array.from( { length: storeys }, ( _, s ) => ( { high: s ? STOREY : LOW, open: [ Array.from( { length: n }, ( _1, i ): Opening => { const deck = front !== 'sills' && s > 0; return { at: ( i + 0.5 ) * bay, wide: s ? deck && i % 2 === s % 2 ? 1.5 : 1.05 : i === door ? 1 : bay * 0.72, foot: s ? deck && i % 2 === s % 2 ? 0.08 : 0.8 : i === door ? 0.12 : 0.5, head: s ? 2.35 : 2.6, across: s || i !== door ? [ 1, 1 ] : [ 1 ], up: s ? [ 2, 1 ] : [ 1 ], as: s ? 'casement' : i === door ? 'door' : 'shop' }; } ), undefined, [ { at: w / 2, wide: 1.4, foot: 0.8, head: 2.3, across: [ 1, 1 ], up: [ 2, 1 ], as: 'casement' } ], undefined ] } ) ), roof: { parapet: 0.5, thick: 0.3 } } );
	const parts: GreenPart[] = [ { by: `${ by } old`, house: body }, { by: 'timber', house: timber } ];
	// ---- before the front a frame of timber, a deck on every storey, half its edge a trough
	if ( front !== 'sills' ) {

		for ( let i = 0; i <= n; i ++ ) timber.posts.push( { foot: [ - w / 2 + 0.12 + i * ( w - 0.24 ) / n, 0.12, out ], head: [ - w / 2 + 0.12 + i * ( w - 0.24 ) / n, top + 0.1, out ], radius: 0.1, wide: [ 0.09, 0.09 ], corner: false, of: 'wood' } );
		for ( let s = 1; s <= storeys; s ++ ) {

			const y = LOW + ( s - 1 ) * STOREY;
			timber.bars.push( { as: 'beam', from: [ - w / 2, y - 0.2, out ], to: [ w / 2, y - 0.2, out ], high: 0.24, wide: 0.12, of: 'wood' } );
			for ( let i = 0; i <= n; i ++ ) timber.bars.push( { as: 'beam', from: [ - w / 2 + 0.12 + i * ( w - 0.24 ) / n, y - 0.18, 0 ], to: [ - w / 2 + 0.12 + i * ( w - 0.24 ) / n, y - 0.18, out + 0.15 ], high: 0.2, wide: 0.1, of: 'wood' } );
			if ( s === storeys ) continue;
			timber.floors.push( { as: 'floor', corners: box( w - 0.06, out + 0.1, [ 0, ( out + 0.1 ) / 2 ] ), holes: [], top: y + 0.02, thick: 0.06, way: [ 1, 0, 0 ], of: 'wood deck' } );
			for ( let i = 0; i < n; i ++ ) {

				const x0 = - w / 2 + 0.24 + i * ( w - 0.24 ) / n, x1 = x0 + ( w - 0.24 ) / n - 0.24;
				if ( front === 'glass' && ( i + s ) % 2 ) { glass.push( curtained( [ [ x0 - 0.1, out ], [ x1 + 0.1, out ], [ x1 + 0.1, 0 ], [ x0 - 0.1, 0 ] ], y + 0.04, [ 0, 0.8, STOREY - 0.4 ], 0.75, () => 'glass', { none: [ 2 ], of: 'wood glass' } ) ); beds.push( bed( 'trough wood', x0 + 0.05, x1 - 0.05, out - 0.5, out - 0.12, y + 0.02, 0.5, { kinds: 'food lush fern slim', soil: 0.45, rim: 0.03 } ) ); continue; }
				if ( lot( i, s, k ) < 0.72 ) beds.push( bed( 'trough wood', x0, x1, out - 0.36, out + 0.06, y + 0.02, 0.62, { kinds: lot( i, s, k + 20 ) < 0.3 ? 'slim herb hangs flower' : 'herb flower hangs shrub cover', soil: 0.5, rim: 0.035 } ) );
				else timber.rails.push( { as: 'rail', line: [ [ x0, y + 0.02, out ], [ x1, y + 0.02, out ] ], high: 1.05, of: 'steel' } );

			}

		}

	} else for ( let s = 1; s < storeys; s ++ ) for ( let i = 0; i < n; i ++ ) if ( lot( i, s, k + 40 ) < 0.8 ) { const x = - w / 2 + ( i + 0.5 ) * bay, y = LOW + ( s - 1 ) * STOREY + 0.8; beds.push( bed( 'sill wood', x - 0.62, x + 0.62, 0.03, 0.27, y - 0.26, 0.24, { kinds: 'flower fern strap hangs cover', soil: 0.2, rim: 0.02 } ) ); }
	// ---- on the roof
	const y = top, inner = insetBy( corners, 0.5 );
	if ( roof === 'glasshouse' ) {

		const ring = box( w - 1.4, 4.6, [ 0, - 3.2 ] ), high = 2.1;
		glass.push( curtained( ring, y, [ 0, 0.7, high ], 0.7, ( c, r, s ) => s === 0 && r === 1 && c === 2 ? 'open' : 'glass', { of: 'steel glass' } ), pitchedOver( { corners: ring, foot: y + high, pitch: 0.62, eave: 0.06, over: 0.05, thick: 0.02, rafter: 0.05, of: 'glass' } ) );
		for ( const r of glass[ glass.length - 1 ].roofs ) r.of = 'glass';
		for ( const z of [ - 1.7, - 3.2, - 4.7 ] ) beds.push( bed( 'bed plank', - w / 2 + 1.1, w / 2 - 1.1, z - 0.45, z + 0.45, y, 0.5, { kinds: 'food', soil: 0.45, rim: 0.04 } ) );
		beds.push( bed( 'bed plank', - w / 2 + 0.6, w / 2 - 0.6, - 8.8, - 6.2, y, 0.35, { kinds: 'meadow herb', rim: 0.04 } ) );

	} else if ( roof === 'meadow' ) beds.push( bed( 'roof meadow', inner[ 3 ][ 0 ], inner[ 1 ][ 0 ], - DEEP + 0.5, - 0.4, y, 0.42, { kinds: 'meadow grass flower cover', soil: 0.35, rim: 0.04 } ) );
	else if ( roof === 'food' ) for ( let i = 0; i < 4; i ++ ) beds.push( bed( 'bed plank', - w / 2 + 0.7, w / 2 - 0.7, - 1.7 - 2 * i, - 0.6 - 2 * i, y, 0.42, { kinds: i % 2 ? 'food herb' : 'food', soil: 0.4, rim: 0.04 } ) );
	else beds.push( bed( 'roof bed wood', - w / 2 + 0.6, w / 2 - 0.6, - 2.4, - 0.5, y, 0.75, { kinds: 'tree shrub herb hangs', soil: 0.75, rim: 0.05, over: [ 0 ] } ), bed( 'roof bed wood', - w / 2 + 0.6, w / 2 - 0.6, - 8.8, - 6.6, y, 0.75, { kinds: 'tree shrub', soil: 0.75, rim: 0.05 } ) );
	if ( sun ) for ( const x of [ - w * 0.27, w * 0.24 ] ) {

		// ( a stem with five leaves over the beds: what they leave of the light is what lettuce wants )
		const foot: Vec = [ x, y, - 2.65 ], head: Vec = [ x + 0.15, y + 2.9, - 2.6 ];
		strands.push( strand( 'rod', curved( [ foot, [ x - 0.06, y + 1.4, - 2.6 ], head ], 6 ), [ 0.055, 0.035 ] ) );
		for ( let i = 0; i < 6; i ++ ) { const a = TURN * i / 6 + 0.4 * lot( i, k ), at: Vec = [ head[ 0 ], head[ 1 ] - 0.13 * ( i % 3 ), head[ 2 ] ]; skins.push( sunLeaf( [ at[ 0 ] + 0.32 * Math.cos( a ), at[ 1 ] + 0.1, at[ 2 ] - 0.32 * Math.sin( a ) ], 1.75, a, 0.16 ) ); strands.push( strand( 'rod', [ [ at[ 0 ], at[ 1 ] - 0.1, at[ 2 ] ], [ at[ 0 ] + 0.34 * Math.cos( a ), at[ 1 ] + 0.1, at[ 2 ] - 0.34 * Math.sin( a ) ] ], 0.018 ) ); }

	}
	// ---- the rain comes down a chain into a barrel
	const x = ( k % 2 ? 1 : - 1 ) * ( w / 2 - 0.45 ), z = front === 'sills' ? 0.55 : out + 0.5;
	strands.push( strand( 'chain', [ [ x, top - 0.1, z ], [ x, 0.95, z ] ], 0.022 ) );
	timber.bars.push( { as: 'tie', from: [ x, top - 0.04, 0 ], to: [ x, top - 0.08, z + 0.1 ], high: 0.08, wide: 0.12, of: 'steel' } );
	timber.posts.push( { foot: [ x, 0.12, z ], head: [ x, 1, z ], radius: 0.34, corner: false, of: 'barrel' } );
	if ( glass.length ) parts.push( { by: 'glass', house: together( ...glass ) } );
	return { climate: 'mild', parts, strands, skins, green: [ { much: 1, wild: 0.3, beds } ] };

}

export interface FutureStreet { houses: readonly OldHouse[]; wide: number; brook: number; much: number; wild: number }
/** The street from where one stands in it: houses on both sides, a brook where the cars were, a bridge from roof to roof. */
export function futureStreet( { houses, wide, brook, much, wild }: FutureStreet = { houses: STREET, wide: 15.6, brook: 1.7, much: 1, wild: 0.2 } ): GreenPlace {

	const all: GreenPlace[] = [], ends = [ 11, 13.5 ], floor = bones(), things = bones(), strands: CreptStrand[] = [], beds: SoilBed[] = [], half = wide / 2, m = Math.ceil( houses.length / 2 );
	houses.forEach( ( h, i ) => { const s = i < m ? 0 : 1; all.push( placeMoved( oldHouse( h, i ), [ s ? half : - half, 0, ends[ s ] - h.wide / 2 ], s ? - Math.PI / 2 : Math.PI / 2 ) ); ends[ s ] -= h.wide + 0.05; } );
	const long = 13 - Math.min( ...ends ), mid = 13 - long / 2, run = ( z: number ) => - 0.7 + 0.8 * Math.sin( z * 0.17 + 0.6 ), N = 44, zs = Array.from( { length: N + 1 }, ( _, i ) => 15 - ( long + 6 ) * i / N ), left = zs.map( ( z ): Corner => [ run( z ) - brook / 2 * ( 0.85 + 0.3 * lot( z ) ), z ] ), right = zs.map( ( z ): Corner => [ run( z ) + brook / 2 * ( 0.85 + 0.3 * lot( z, 1 ) ), z ] );
	// ---- pavement on both sides of the brook, a bed along either bank with gaps where one comes to the water
	floor.floors.push( { as: 'floor', corners: [ [ - half, 15 ], ...left, [ - half, zs[ N ] ] ], holes: [], top: 0.1, thick: 0.3, way: [ 0, 0, 1 ], of: 'paved' }, { as: 'floor', corners: [ ...right, [ half, zs[ N ] ], [ half, 15 ] ].reverse() as Corner[], holes: [], top: 0.1, thick: 0.3, way: [ 0, 0, 1 ], of: 'paved' } );
	for ( let i = 0; i < N; i ++ ) for ( const e of [ 0, 1 ] ) {

		if ( lot( Math.floor( i / 3 ), e, 5 ) < 0.42 || i % 11 === 6 || i < 2 ) continue;
		const line = e ? right : left, a = line[ i ], b = line[ i + 1 ], o = ( e ? 1 : - 1 ) * ( 0.55 + 0.55 * lot( Math.floor( i / 2 ), e, 6 ) ), ring: Corner[] = [ [ a[ 0 ] + o, a[ 1 ] ], [ a[ 0 ], a[ 1 ] ], [ b[ 0 ], b[ 1 ] ], [ b[ 0 ] + o, b[ 1 ] ] ];
		beds.push( { of: 'bank bed', ring: e ? ring.reverse() : ring, foot: 0, high: 0.14, soil: 1, rim: 0, kinds: [ 'grass flower cover', 'fern strap cover', 'flower cover grass', 'water fern cover' ][ Math.floor( i / 3 ) % 4 ] } );

	}
	// ---- trees before the houses, benches between them, planks over the brook
	for ( let k = 0; k < 6; k ++ ) { const z = 5.2 - k * 7.2, e = k % 2 ? 1 : - 1, x = e * ( half - 3.6 ); beds.push( bed( 'tree pit', x - 0.7, x + 0.7, z - 1.1, z + 1.1, 0.02, 0.12, { soil: 1.4, rim: 0, kinds: k % 3 ? 'elder cover flower' : 'slender-tree cover fern' } ) ); things.floors.push( { as: 'floor', corners: box( 0.5, 1.9, [ x, z - 2.6 ] ), holes: [], top: 0.55, thick: 0.08, way: [ 0, 0, 1 ], of: 'wood bench' } ); for ( const q of [ - 0.65, 0.65 ] ) things.posts.push( { foot: [ x, 0.1, z - 2.6 + q ], head: [ x, 0.47, z - 2.6 + q ], radius: 0.1, wide: [ 0.2, 0.05 ], corner: false, of: 'wood' } ); }
	for ( let i = 6; i < N; i += 11 ) { const z = ( zs[ i ] + zs[ i + 1 ] ) / 2, x = run( z ); for ( let q = 0; q < 5; q ++ ) things.floors.push( { as: 'floor', corners: box( brook + 1.5, 0.23, [ x, z + ( q - 2 ) * 0.25 ] ), holes: [], top: 0.24, thick: 0.07, way: [ 1, 0, 0 ], of: 'wood plank' } ); }
	// ---- the bridge: two bows of glued timber, a deck hung between, troughs for its breast
	const by = LOW + 2 * STOREY, bz = - 11.5;
	for ( const e of [ - 1, 1 ] ) {

		const line = bow( [ - half, by - 1.7, bz + e * 1.05 ], [ half, by - 1.7, bz + e * 1.05 ], 1.55, 22 );
		strands.push( strand( 'glulam', line, 0.11 ) );
		for ( let i = 2; i < 21; i += 3 ) strands.push( strand( 'glulam', [ line[ i ], [ line[ i ][ 0 ], by - 0.05, line[ i ][ 2 ] ] ], 0.045 ) );
		for ( let i = 0; i < 6; i ++ ) { const x0 = - half + 0.2 + i * ( wide - 0.4 ) / 6; beds.push( bed( 'trough wood', x0, x0 + ( wide - 0.4 ) / 6 - 0.1, bz + ( e > 0 ? 0.85 : - 1.25 ), bz + ( e > 0 ? 1.25 : - 0.85 ), by, 0.8, { soil: 0.6, rim: 0.04, kinds: i % 3 === 1 ? 'slim flower hangs' : 'shrub flower herb hangs' } ) ); }

	}
	things.floors.push( { as: 'floor', corners: box( wide, 2.5, [ 0, bz ] ), holes: [], top: by, thick: 0.12, way: [ 1, 0, 0 ], of: 'wood deck' } );
	const merged = new Map<string, Skeleton[]>();
	for ( const p of all.flatMap( ( a ) => a.parts ) ) { const has = merged.get( p.by ); if ( has ) has.push( p.house ); else merged.set( p.by, [ p.house ] ); }
	const parts: GreenPart[] = [ ...[ ...merged ].map( ( [ by, h ] ) => ( { by, house: together( ...h ) } ) ), { by: 'timber things', house: things }, { by: 'paved', house: floor } ];
	return { climate: 'mild', parts, strands: [ ...strands, ...all.flatMap( ( a ) => a.strands ?? [] ) ], skins: all.flatMap( ( a ) => a.skins ?? [] ), waters: [ { ring: [ ...left, ...[ ...right ].reverse() ].reverse(), top: - 0.02, deep: 0.35 } ], green: [ { much, wild, beds: [ ...beds, ...all.flatMap( ( a ) => a.green?.[ 0 ].beds ?? [] ) ], adds: [ 'wires' ], step: 0.5, around: 0, stranglers: [] } ], seed: 2, set: [ plant( 'slender-tree', [ - 3, 0, mid - long / 2 - 9 ], 2, 1 ), plant( 'slender-tree', [ 4.5, 0, mid - long / 2 - 12 ], 2.3, 2, 2 ), plant( 'tiered-pine', [ 0.5, 0, mid - long / 2 - 17 ], 1.5, 3 ) ] };

}

// ---- a dwelling that was grown

/** `trees`: how many stand in the ring; `ring`: its radius; `room`: the radius of the room above, how high its floor lies, how high it is; `cap`: how far its roof reaches. */
export interface GrownDwelling { trees: number; ring: number; room: readonly [ radius: number, floor: number, high: number ]; cap: readonly [ out: number, high: number ]; much: number; wild: number }
export function grownDwelling( { trees, ring: R, room: [ rr, floor, high ], cap: [ co, ch ], much, wild }: GrownDwelling = { trees: 10, ring: 4.3, room: [ 3.55, 3.35, 3.1 ], cap: [ 1.35, 3 ], much: 1, wild: 0.45 } ): GreenPlace {

	const strands: CreptStrand[] = [], skins: Spread[] = [], s = bones(), beds: SoilBed[] = [], set = [], at = ( a: number, r: number, y: number ): Vec => [ r * Math.sin( a ), y, r * Math.cos( a ) ], head = floor + high;
	const angle = ( i: number ) => TURN * ( i + 0.5 ) / trees;
	for ( let i = 0; i < trees; i ++ ) {

		// ( two young trees wound about each other have become one stem: it parts where the floor lies on it )
		const a = angle( i ), wind = ( phase: number, off: number, line: Vec[] ): Vec[] => { const p = curved( line, 7 ); return p.map( ( [ x, y, z ], k ) => { const q = phase + 0.62 * y, o = off * ( 1 - 0.6 * k / p.length ); return [ x + o * Math.cos( q ), y, z + o * Math.sin( q ) ]; } ); };
		const up = [ at( a, R + 0.5, - 0.15 ), at( a, R + 0.06, 0.55 ), at( a, R - 0.1, 1.8 ), at( a, R - 0.35, floor - 0.35 ), at( a, rr + 0.32, floor + 0.7 ), at( a, rr + 0.4, floor + 0.55 * high ), at( a, rr + 0.1, head - 0.1 ), at( a, rr + 0.55, head + 0.9 ), at( a, rr + 1.3, head + 2.1 ) ];
		for ( const ph of [ 0, 2.1, 4.2 ] ) strands.push( thick( strand( 'trunk', wind( ph + i, 0.15, up ), 0.2 ), ( t ) => ( 0.2 * ( 1 - 0.3 * t ) + 0.2 * Math.max( 0, 0.09 - t ) / 0.09 ) * Math.min( 1, 0.25 + ( 1 - t ) / 0.08 ) ) );
		if ( i !== 0 && i !== trees - 1 ) strands.push( thick( strand( 'trunk', wind( i, 0.05, [ at( a, R - 0.2, floor - 1.2 ), at( a + 0.05, R + 0.5, floor - 0.3 ), at( a + 0.1, R + 1.5, floor + 0.9 ), at( a + 0.12, R + 1.9, floor + 2.6 ) ] ), 0.1 ), ( t ) => 0.13 - 0.095 * t ) );
		// ( the crown goes on from the stem as the stem goes: its foot lies within the last of it, and ferns sit where they meet )
		const line = curved( up, 7 ), end = line[ line.length - 1 ], foot = line[ line.length - 4 ], slope: readonly [ number, number ] = [ ( end[ 0 ] - foot[ 0 ] ) / ( end[ 1 ] - foot[ 1 ] ), ( end[ 2 ] - foot[ 2 ] ) / ( end[ 1 ] - foot[ 1 ] ) ];
		set.push( plant( 'little-fig', foot, 0.85 + 0.3 * lot( i, 1 ), 6 * lot( i, 2 ), 1 + i % 3, slope ), plant( 'shield-fern', at( a, rr + 0.95 + 0.12, foot[ 1 ] - 0.05 ), 0.4 + 0.2 * lot( i, 7 ), 6 * lot( i, 8 ), 1 + i, [ 0.7 * Math.sin( a ), 0.7 * Math.cos( a ) ] ) );
		if ( i !== 0 && i !== trees - 1 ) set.push( plant( 'slender-tree', at( a + 0.12, R + 1.88, floor + 2.4 ), 0.42 + 0.2 * lot( i, 3 ), 6 * lot( i, 4 ), 1 + i % 3, [ 0.25 * Math.sin( a ), 0.25 * Math.cos( a ) ] ) );
		// ( between one and the next shoots led across, grown fast where they cross: a wall that is alive; none where one goes in )
		const b = angle( i + 1 ), way = i === trees - 1;
		if ( ! way ) for ( let k = 0; k < 5; k ++ ) for ( const e of [ 0, 1 ] ) { const y0 = - 0.1 + 0.62 * k, y1 = y0 + 1.15; strands.push( thick( strand( 'trunk', curved( [ at( e ? b : a, R - 0.02, y0 ), at( ( a + b ) / 2 + ( e ? 0.06 : - 0.06 ), R * 0.985 + ( e ? 0.05 : - 0.05 ), ( y0 + y1 ) / 2 ), at( e ? a : b, R - 0.1, Math.min( floor - 0.4, y1 ) ) ], 5 ), 0.045 ), ( t ) => 0.06 - 0.028 * t ) ); }
		strands.push( strand( 'trunk', curved( [ at( a, R - 0.3, floor - 0.5 ), at( ( a + b ) / 2, R - 0.25, floor - 0.62 + ( way ? 0.25 : 0 ) ), at( b, R - 0.3, floor - 0.5 ) ], 7 ), 0.095 ) );

	}
	// ---- the room below: woven and daubed inside the trees, open to the front
	const n = 60, web = ( prof: ( t: number ) => readonly [ number, number ], m: number, more: ( a: number ) => number = () => 0 ): Vec[][] => Array.from( { length: m + 1 }, ( _, i ) => { const [ r, y ] = prof( i / m ); return Array.from( { length: n + 1 }, ( _1, k ) => { const a = TURN * k / n; return at( a, r + more( a ) * i / m, y ); } ); } );
	/** Round windows in a net whose rows go up evenly: where each is about the ring, how high its middle lies, half its breadth and its height, metres. */
	const eyes = ( m: number, prof: ( t: number ) => readonly [ number, number ], holes: ReadonlyArray<readonly [ angle: number, y: number, half: number, tall: number ]>, places = n ): Eye[] => { const low = prof( 0 )[ 1 ], row = ( prof( 1 )[ 1 ] - low ) / m; return holes.map( ( [ a, y, w, t ] ) => ( { row: ( y - low ) / row, place: ( a / TURN * places + places ) % places, high: t / row, wide: w / ( prof( Math.max( 0, Math.min( 1, ( y - low ) / row / m ) ) )[ 0 ] * TURN / places ) } ) ); };
	const low = ( t: number ) => [ R - 0.55, 0.1 + ( floor - 0.75 ) * t ] as const, lowEyes = eyes( 14, low, [ [ 0, 0.4, 1.15, 2.2 ], [ 0.95, 1.45, 0.62, 0.62 ], [ 5.3, 1.45, 0.62, 0.62 ], [ 2.2, 1.5, 0.7, 0.7 ], [ 3.9, 1.5, 0.7, 0.7 ] ] );
	skins.push( eyed( 'plaster', 0.16, web( low, 14 ), lowEyes ), eyed( 'glass', 0.02, web( ( t ) => [ low( t )[ 0 ] - 0.05, low( t )[ 1 ] ], 14 ), lowEyes.slice( 1 ), true ) );
	// ---- the room above: a bud, woven, with eyes to every side
	const bud = ( t: number ) => [ rr * ( 0.86 + 0.42 * Math.sin( Math.PI * ( 0.12 + 0.72 * t ) ) - 0.28 ), floor + 0.05 + high * t ] as const, budEyes = eyes( 18, bud, [ [ 0, floor + 1.4, 1.05, 1 ], [ 0.95, floor + 1.45, 0.75, 0.8 ], [ 5.3, floor + 1.1, 0.5, 1.05 ], [ 2, floor + 1.4, 0.8, 0.8 ], [ 3.1, floor + 1.4, 0.9, 0.8 ], [ 4.2, floor + 1.4, 0.8, 0.8 ] ] );
	skins.push( eyed( 'wattle', 0.12, web( bud, 18 ), budEyes ), eyed( 'glass', 0.02, web( ( t ) => [ bud( t )[ 0 ] - 0.05, bud( t )[ 1 ] ], 18 ), budEyes, true ) );
	// ---- its cap: shingles in one skin that swings out over every window like a petal
	const cap = ( t: number ) => [ ( rr + co ) * ( 1 - t ) ** 0.82 * ( 1 - 0.1 * Math.sin( Math.PI * t ) ) + 0.12 * t, head - 0.35 + ch * ( 0.42 * t + 0.58 * t ** 1.7 ) ] as const;
	skins.push( { of: 'shingle', thick: 0.12, net: Array.from( { length: 17 }, ( _, i ) => { const t = i / 16, [ r, y ] = cap( t ); return Array.from( { length: n + 1 }, ( _1, k ) => { const a = TURN * k / n, w = Math.cos( 5 * a ) * ( 1 - t ) ** 2; return at( a, r + 0.32 * w, y + 0.26 * w ); } ); } ) } );
	// ---- a gallery round it, its breast woven of rods; a winding stair hung on the trees
	const circle = ( r: number, m = 30 ): Corner[] => Array.from( { length: m }, ( _, k ): Corner => { const p = at( TURN * k / m, r, 0 ); return [ p[ 0 ], p[ 2 ] ]; } ), out = rr + 1.45, stair = [ 0.62, 2.25 ] as const;
	s.floors.push( { as: 'floor', corners: circle( out ), holes: [ circle( rr * 0.8 ) ], top: floor, thick: 0.09, way: [ 1, 0, 0 ], of: 'wood deck' }, { as: 'floor', corners: circle( R - 0.6 ), holes: [], top: 0.12, thick: 0.12, way: [ 1, 0, 0 ], of: 'wood floor' } );
	const m = 64, along = Array.from( { length: m + 1 }, ( _, k ) => stair[ 0 ] + 0.32 + ( TURN - 0.37 ) * k / m );
	for ( const h of [ 0.12, 0.42, 0.74, 1.02 ] ) strands.push( strand( h > 1 ? 'trunk' : 'withy', along.map( ( a, k ) => at( a, out - 0.06 + 0.035 * ( k % 2 ? 1 : - 1 ), floor + h + 0.05 * Math.sin( 7 * a + 9 * h ) ) ), h > 1 ? 0.035 : 0.018 ) );
	for ( let k = 0; k <= m; k ++ ) strands.push( strand( 'withy', [ at( along[ k ], out - 0.06, floor - 0.05 ), at( along[ k ] + 0.03 * ( lot( k ) - 0.5 ), out - 0.06, floor + 1.03 ) ], 0.013 ) );
	const steps = 19, tread = ( k: number ) => stair[ 1 ] - ( stair[ 1 ] - stair[ 0 ] ) * ( k + 0.5 ) / steps;
	for ( let k = 0; k < steps; k ++ ) { const a = tread( k ), y = floor * ( k + 1 ) / ( steps + 1 ), h = 0.066, q = ( b: number, r: number ): Corner => { const p = at( b, r, 0 ); return [ p[ 0 ], p[ 2 ] ]; }; s.floors.push( { as: 'floor', corners: [ q( a - h, R + 0.28 ), q( a - h, R + 1.42 ), q( a + h, R + 1.42 ), q( a + h, R + 0.28 ) ], holes: [], top: y, thick: 0.09, way: [ 0, 0, 1 ], of: 'wood tread' } ); strands.push( strand( 'withy', [ at( a, R + 1.36, y - 0.05 ), at( a, R + 1.38, y + 0.98 ) ], 0.014 ) ); }
	for ( const [ r, dy, w ] of [ [ R + 0.34, - 0.16, 0.075 ], [ R + 1.34, - 0.15, 0.065 ], [ R + 1.38, 0.98, 0.032 ] ] ) strands.push( strand( 'trunk', Array.from( { length: 24 }, ( _, k ) => { const t = k / 23; return at( stair[ 1 ] + 0.05 - ( stair[ 1 ] - stair[ 0 ] + 0.05 ) * t, r, floor * ( 0.02 + 0.96 * t ) + dy ); } ), w ) );
	// ---- a small room that hangs from a bough like a nest, a plank to it
	const pa = - 1.15, pod = at( pa, rr + 4, floor + 1.35 ), pn = 28, egg = ( grow: number ): Vec[][] => Array.from( { length: 15 }, ( _, i ) => { const t = i / 14, r = 1.42 * Math.sin( Math.PI * ( 0.07 + 0.9 * t ) ) ** 0.72 * ( 1 - 0.22 * t ) + grow, y = pod[ 1 ] - 1.45 + 3.3 * t; return Array.from( { length: pn + 1 }, ( _1, k ): Vec => { const a = TURN * k / pn; return [ pod[ 0 ] + r * Math.sin( a ), y, pod[ 2 ] + r * Math.cos( a ) ]; } ); } ), podEyes = eyes( 14, ( t ) => [ 1.4, pod[ 1 ] - 1.45 + 3.3 * t ], ( [ [ 0.1, 0.1, 0.62, 0.62 ], [ pa + Math.PI, - 0.2, 0.55, 0.95 ], [ pa, 0.1, 0.62, 0.62 ] ] as const ).map( ( [ a, y, w, t ] ) => [ a, pod[ 1 ] + y, w, t ] as const ), pn );
	skins.push( eyed( 'wattle', 0.08, egg( 0 ), podEyes ), eyed( 'glass', 0.02, egg( - 0.05 ), podEyes, true ) );
	for ( const e of [ - 0.12, 0.12 ] ) strands.push( thick( strand( 'trunk', curved( [ at( pa + e, R - 0.05, 0 ), at( pa + e, R + 0.1, floor - 0.6 ), at( pa + e * 0.6, R + 1, floor + 2.6 ), at( pa, rr + 2.7, floor + 4.5 ), [ pod[ 0 ] + e, pod[ 1 ] + 2.9, pod[ 2 ] ], [ pod[ 0 ] + e * 0.5, pod[ 1 ] + 1.8, pod[ 2 ] ] ], 7 ), 0.2 ), ( t ) => 0.24 - 0.15 * t ) );
	const p0 = at( pa, out - 0.1, 0 ), p1 = at( pa, rr + 2.7, 0 ), side: Corner = [ 0.4 * Math.cos( pa ), - 0.4 * Math.sin( pa ) ];
	s.floors.push( { as: 'floor', corners: [ [ p0[ 0 ] + side[ 0 ], p0[ 2 ] + side[ 1 ] ], [ p1[ 0 ] + side[ 0 ], p1[ 2 ] + side[ 1 ] ], [ p1[ 0 ] - side[ 0 ], p1[ 2 ] - side[ 1 ] ], [ p0[ 0 ] - side[ 0 ], p0[ 2 ] - side[ 1 ] ] ], holes: [], top: floor + 0.03, thick: 0.07, way: [ 0, 0, 1 ], of: 'wood deck' } );
	set.push( plant( 'little-fig', at( pa, rr + 2.8, floor + 4.3 ), 0.8, 1, 2, [ - 0.2, 0.1 ] ) );
	// ---- what has come up on it by itself: moss and grass on the cap, ferns where a stem goes through it, vines over the gallery's edge
	for ( let k = 0; k < 230; k ++ ) { const t = 0.03 + 0.8 * lot( k, 51 ) ** 1.5, a = TURN * lot( k, 52 ), [ r, y ] = cap( t ), w = Math.cos( 5 * a ) * ( 1 - t ) ** 2, q = lot( Math.floor( a * 3 ), 53 ) + 0.35 * lot( k, 54 ); if ( q < 0.62 ) continue; const slope: readonly [ number, number ] = [ 0.45 * Math.sin( a ), 0.45 * Math.cos( a ) ]; set.push( plant( q > 1.1 ? 'meadow-grass' : lot( k, 55 ) < 0.6 ? 'cushion-moss' : 'creeping-leaf', at( a, r + 0.32 * w, y + 0.26 * w + 0.06 ), q > 1.1 ? 0.5 + 0.3 * lot( k, 56 ) : 1.8 + 2.4 * lot( k, 56 ), 6 * lot( k, 57 ), k, slope ) ); }
	for ( let i = 0; i < trees; i ++ ) for ( let k = 0; k < 2; k ++ ) if ( lot( i, k, 58 ) < 0.75 ) { const a = angle( i ) + 0.16 * ( k - 0.5 ), y = k ? floor + 2.2 * lot( i, 59 ) : 1 + 1.4 * lot( i, 60 ); set.push( plant( 'shield-fern', at( a, ( k ? rr + 0.36 : R - 0.1 ) + 0.2, y ), 0.35 + 0.25 * lot( i, k, 61 ), 6 * lot( i, k, 62 ), 1 + i, [ 0.8 * Math.sin( a ), 0.8 * Math.cos( a ) ] ) ); }
	for ( let k = 0; k < 70; k ++ ) { const a = stair[ 0 ] + 0.4 + ( TURN - 0.55 ) * lot( k, 63 ); if ( lot( Math.floor( a * 2.2 ), 64 ) > 0.45 ) set.push( plant( 'trailing-vine', at( a, out - 0.02, floor - 0.02 ), 0.8 + 0.8 * lot( k, 65 ), Math.PI / 2 - a, k ) ); }
	// ---- the garden: a pool that the roof fills, a way of round stones, beds that nobody edged
	const pool = Array.from( { length: 18 }, ( _, k ): Corner => { const a = - TURN * k / 18, r = 1.9 * ( 1 + 0.16 * Math.sin( 2 * a + 1 ) + 0.07 * Math.sin( 5 * a ) ); return [ - 5.4 + 1.3 * r * Math.cos( a ), 7.4 + 0.75 * r * Math.sin( a ) ]; } ), earth = bones( { floors: [ { as: 'floor', corners: box( 44, 44 ), holes: [ pool ], top: 0, thick: 0.4, way: [ 1, 0, 0 ], of: 'garden' } ] } );
	for ( let k = 0; k < 9; k ++ ) { const z = R + 0.5 + 0.92 * k, x = 0.35 * Math.sin( k * 0.8 ), r = 0.36 + 0.1 * lot( k ); s.grounds.push( { corners: Array.from( { length: 11 }, ( _, q ): Corner => [ x + r * Math.cos( - TURN * q / 11 ), z + r * Math.sin( - TURN * q / 11 ) ] ), foot: - 0.05, high: 0.1, of: 'rock step' } ); }
	const plot = box( 5, 0.95, [ 6.2, 9.4 ] );
	for ( const dz of [ 0, 1.5, 3 ] ) beds.push( { of: 'bed withy', ring: plot.map( ( [ x, z ] ): Corner => [ x, z - dz ] ), foot: 0, high: 0.36, soil: 0.45, rim: 0.05, kinds: 'food' } );
	const free = ( x: number, z: number ) => Math.abs( x - 0.2 ) > 0.75 || z < 0;
	return { climate: 'mild', parts: [ { by: 'wood', house: s }, { by: 'garden', house: earth } ], strands, skins, set, waters: [ { ring: pool, top: - 0.06, deep: 0.5 } ], seed: 4, green: [ { on: [ 'wood' ], much, wild, beds, adds: [], bare: true }, { on: [ 'garden' ], much, wild, adds: [], around: 0, step: 0.5, drift: 2.6, climbs: [], stranglers: [], kinds: 'young-turf soft-grass', only: ( [ x, , z ] ) => { const r = Math.hypot( x, z ); return r > R + 1.6 && r < 16 && free( x, z ) && within( { corners: pool, holes: [] }, x, z ) < - 0.7 && ! ( x > 3.4 && x < 9 && z > 5.6 && z < 10.2 ); } }, { on: [ 'garden' ], much, wild, adds: [], around: 0, step: 0.5, drift: 2.2, climbs: [], stranglers: [], seed: 5, kinds: 'fern flower round-leaf small-leaf-shrub meadow plume-grass violet-grass cliff-shrub', likes: { 'small-leaf-shrub': 1.6, 'wall-flower': 2, 'shield-fern': 2, 'plume-grass': 0.5 }, only: ( [ x, , z ] ) => { const r = Math.hypot( x, z ), o = within( { corners: pool, holes: [] }, x, z ); return free( x, z ) && ( r > R + 0.6 && r < R + 1.6 || o < - 0.02 && o > - 0.7 ) && ! ( x > 3 && z > - 2 && r < R + 2 ); } } ] };

}
