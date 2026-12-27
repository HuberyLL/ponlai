// What Rome built of arches: the arena, the theatre with its wall behind the stage, the bridge that carries
// water, the arch over a road, the great vaulted hall, the gate of a town.
//
// Nearly all of it is one thing said again: a storey of wall with an opening in every bay and half columns
// before it that carry a beam, laid along whatever line ( render/building/plan/Fronted.ts ). The columns
// carry nothing; they give the storey its measure, and each storey higher up has a lighter order.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Hole, type Order, type Skeleton, type Stretch, type Wall, ORDERS, alongRun, bones, box, carried, columnFor, entablature, evenly, fronted, longOf, moveOut, porch, ringWall, roundRun, seats, shifted, sizesOf, skeletonsTogether as together, walledAs } from '../../../../packages/render/building.ts';
import type { Corner } from '../../../../packages/render/building.ts';

const flat = ( from: Corner, to: Corner, thick = 1, foot = 0 ): Stretch => ( { from: [ from[ 0 ], foot, from[ 1 ] ], to: [ to[ 0 ], foot, to[ 1 ] ], thick, head: [ [ 0, 1 ], [ 99999, 1 ] ] } );
const closedLine = ( on: readonly Corner[] ): Stretch[] => on.map( ( p, i ) => flat( p, on[ ( i + 1 ) % on.length ] ) );
const head = ( high: number ): Wall[ 'head' ] => [ [ 0, high ], [ 99999, high ] ];

/** The corners of an ellipse walked as walls are, `n` of them, all its sides alike; the first lies half a side to the left of the middle of the front. */
export function ellipse( a: number, b: number, n: number ): Corner[] {

	const m = 7200, at = ( t: number ): Corner => [ a * Math.sin( t ), b * Math.cos( t ) ], run = [ 0 ];
	for ( let k = 1; k <= m; k ++ ) { const [ p, q ] = [ at( ( k - 1 ) / m * 2 * Math.PI ), at( k / m * 2 * Math.PI ) ]; run.push( run[ k - 1 ] + Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) ); }
	let k = 0;
	const out: Corner[] = [];
	for ( let i = 0; i < n; i ++ ) { const s = ( i - 0.5 + ( i ? 0 : n ) ) / n * run[ m ]; if ( ! i ) k = 0; while ( run[ k + 1 ] < s && k < m - 1 ) k ++; out.push( at( ( k + ( s - run[ k ] ) / ( run[ k + 1 ] - run[ k ] ) ) / m * 2 * Math.PI ) ); if ( ! i ) k = 0; }
	return out;

}

export interface Arena { half: readonly [ number, number ]; field: readonly [ number, number ]; n: number; storeys: ReadonlyArray<{ order: Order; high: number; pedestal: number }>; attic: { order: Order; high: number; pedestal: number }; arch: { wide: number; low: number; high: number }; rows: { rise: number; wall: number; gallery: number }; /** only its outside, for a picture that shows no more */ shell?: boolean }
/** An arena: storeys of arches one over the other round an ellipse, a wall with windows over them, seats inside. */
export function arena( { half: [ a, b ], field, n, storeys, attic, arch, rows, shell }: Arena ): Skeleton {

	const line = ellipse( a - 0.6, b - 0.6, n ), all: Skeleton[] = [], inner = ( by: number ) => moveOut( line, () => - by ), deep = 6.2;
	let foot = 0.7;
	all.push( bones( { walls: [ 0, 1 ].flatMap( ( k ) => ringWall( moveOut( line, () => 1.1 + 0.5 * k ), { foot: 0.35 * ( 1 - k ), high: 0.35, thick: 1.1, of: 'step' } ) ), floors: [ { as: 'floor', of: 'pavement', corners: moveOut( line, () => 0.6 ), holes: [ inner( 12 ) ], top: foot, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) );
	storeys.forEach( ( { order, high, pedestal }, k ) => {

		all.push( fronted( closedLine( line ), { order, high, foot, pedestal, bay: 1000, thick: 2.2, of: 'arcade', sunk: 0.35, opens: { wide: arch.wide, high: k ? arch.high : arch.low, foot: k ? pedestal : 0, ring: 0.75 } } ) );
		if ( ! shell ) all.push( fronted( closedLine( inner( deep ) ), { order, high, foot, bay: 1000, thick: 1.8, of: 'arcade', bare: true, opens: { wide: arch.wide * 0.85, high: arch.high, ring: 0.6 } } ) );
		foot += high;
		all.push( bones( { floors: [ { as: 'floor', of: 'gallery', corners: inner( 0.9 ), holes: [ inner( shell ? 4.4 : 2 * deep - 0.5 ) ], top: foot, thick: 0.8, way: [ 1, 0, 0 ] } ] } ) );

	} );
	const top = fronted( closedLine( line ), { ...attic, foot, bay: 1000, thick: 1.8, of: 'attic', flat: 0.22, sunk: 0.3, opens: { wide: 1.6, high: 2, foot: attic.pedestal + 1.9, rise: 0, ring: 0.5, every: [ true, false ] } } );
	// ( windows stand in every other bay; under the last cornice are the brackets that carried the masts of the awning )
	const d = columnFor( attic.order, attic.high - attic.pedestal );
	top.walls = top.walls.map( ( w, i ) => i % 2 ? { ...w, holes: [] } : w );
	const y = foot + 0.62 * attic.high;
	all.push( top, bones( { corbels: [ { of: 'bracket', size: 0.8, places: closedLine( line ).flatMap( ( r ) => { const l = longOf( r ); return [ 0.25, 0.5, 0.75 ].map( ( t ) => { const { at, along } = alongRun( r, t * l ), out: Vec = [ - along[ 2 ], 0, along[ 0 ] ]; return { at: [ at[ 0 ] - 0.1 * d * out[ 0 ], y, at[ 2 ] - 0.1 * d * out[ 2 ] ] as Vec, along, out, further: 1 }; } ); } ) } ] } ) );
	if ( shell ) return together( ...all );
	// ---- the seats: rows about the field, each so much higher and further out, as many as there is room for before the inner wall
	const ring = ellipse( ...field, n ), room = Math.min( a - field[ 0 ], b - field[ 1 ] ) - 2 * deep, count = Math.floor( room / rows.gallery ), rise = ( foot - rows.wall - 6 ) / count;
	all.push( bones( { walls: ringWall( [ ...ring ].reverse(), { high: rows.wall, thick: 0.8, of: 'podium' } ), floors: [ { as: 'floor', of: 'sand', corners: ring, holes: [], top: 0.1, thick: 0.2, way: [ 1, 0, 0 ] } ] } ) );
	// ( walked with their outside to the right, a row looks away from the field: it is turned round )
	for ( let k = 0; k < count; k ++ ) all.push( bones( { walls: ringWall( moveOut( ring, () => k * rows.gallery + rows.gallery + 0.1 ), { foot: rows.wall + k * rise - ( k ? 0 : 0.5 ), high: rise + ( k ? 0 : 0.5 ), thick: rows.gallery + 0.2, of: 'seat' } ) } ) );
	return together( ...all );

}

export interface Theatre { orchestra: number; rows: ReadonlyArray<{ n: number; tread: number; walk: number }>; rise: number; stage: { wide: number; deep: number; high: number }; wall: { wide: number; high: number; thick: number }; storeys: ReadonlyArray<{ order: Order; high: number; pedestal: number }>; /** a passage under columns round the uppermost row */ crown?: boolean }
/** A theatre: seats in a half round on a slope or on vaults, a low stage, and behind it a wall as high as the seats with storeys of columns before it. The seats look to - z. */
export function theatre( { orchestra, rows, rise, stage, wall, storeys, crown }: Theatre ): Skeleton {

	const radii: number[] = [], all: Skeleton[] = [], zs = - 1.5, zw = zs - stage.deep;
	let r = orchestra;
	const half = ( q: number ): Corner[] => Array.from( { length: 41 }, ( _, k ): Corner => { const a = Math.PI * k / 40; return [ - q * Math.cos( a ), q * Math.sin( a ) ]; } );
	// ( a walk between two blocks of seats is as high as the last of them )
	for ( const { n, tread, walk } of rows ) { for ( let k = 0; k < n; k ++ ) { radii.push( r ); r += tread; } all.push( bones( { floors: [ { as: 'floor', of: 'round floor', corners: [ ...half( r - 0.6 ).reverse(), ...half( r + walk ) ], holes: [], top: radii.length * rise - 0.01, thick: 0.25, way: [ 1, 0, 0 ] } ] } ) ); r += walk; }
	const high = radii.length * rise;
	all.push( seats( [ 0, 0 ], radii, rise ), bones( { floors: [ { as: 'floor', of: 'marble floor', corners: Array.from( { length: 25 }, ( _, k ): Corner => { const a = Math.PI * k / 24; return [ - orchestra * Math.cos( a ), orchestra * Math.sin( a ) ]; } ), holes: [], top: 0.02, thick: 0.2, way: [ 1, 0, 0 ] } ] } ) );
	// ---- the cut ends of the seats, that climb with them, and the wall outside
	const end = radii.map( ( q, k ) => [ [ q - orchestra, ( k + 1 ) * rise + 0.25 ], [ ( radii[ k + 1 ] ?? r ) - orchestra, ( k + 1 ) * rise + 0.25 ] ] as const ).flat();
	all.push( bones( { walls: [ walledAs( { from: [ orchestra, 0, - 0.5 ], to: [ r, 0, - 0.5 ], thick: 1, head: end }, 'side', 'free' ), walledAs( { from: [ - r, 0, - 0.5 ], to: [ - orchestra, 0, - 0.5 ], thick: 1, head: [ ...end ].reverse().map( ( [ s, h ] ) => [ r - orchestra - s, h ] as const ) }, 'side', 'free' ), walledAs( { ...roundRun( [ 0, 0 ], r + 0.6, { thick: 1.2, head: head( high + ( crown ? 0.4 : 1.6 ) ) }, { from: Math.PI, turn: - Math.PI } ) }, 'outer wall' ) ] } ) );
	if ( crown ) { const run = roundRun( [ 0, 0 ], r - 0.5, { thick: 1, head: head( 1 ) }, { foot: high, from: Math.PI, turn: - Math.PI } ), d = 0.55; all.push( fronted( [ run ], { order: ORDERS.tuscan, high: d * 9, foot: high, bay: 2.6, thick: 0.02, of: 'none', d } ) ); }
	// ---- the stage: a low wall with niches, its floor
	all.push( bones( { walls: [ walledAs( { from: [ - stage.wide / 2, 0, zs - 0.4 ], to: [ stage.wide / 2, 0, zs - 0.4 ], thick: 0.8, head: head( stage.high ), holes: evenly( 9, stage.wide, 4 ).map( ( at, k ): Hole => ( { at, wide: k % 2 ? 1.4 : 1.9, foot: 0.2, head: k % 2 ? 0.55 : 0.95, ...k % 2 ? { rise: 0.35, arch: 'arc' as const } : { rests: 0.1 }, ring: 0.12 } ) ) }, 'podium' ) ], floors: [ { as: 'floor', of: 'boards', corners: [ [ - stage.wide / 2, zs - 0.4 ], [ stage.wide / 2, zs - 0.4 ], [ stage.wide / 2, zw ], [ - stage.wide / 2, zw ] ], holes: [], top: stage.high, thick: 0.3, way: [ 0, 0, 1 ] } ] } ) );
	// ---- the wall behind it. Groups of columns stand forward; between them the wall steps back round a door with a porch of its own, and in the storeys above round a niche
	const w = stage.wide, doors = [ - 0.3 * w, 0, 0.3 * w ], king = ( k: number ) => k === 1, door = ( k: number ) => king( k ) ? { wide: 3.4, high: 5.4 } : { wide: 2.6, high: 4 };
	all.push( bones( { walls: [ walledAs( { from: [ - wall.wide / 2, 0, zw - 2.4 - wall.thick / 2 ], to: [ wall.wide / 2, 0, zw - 2.4 - wall.thick / 2 ], thick: wall.thick, head: head( wall.high ), holes: doors.map( ( x, k ): Hole => ( { at: wall.wide / 2 + x, wide: door( k ).wide, foot: 0, head: stage.high + door( k ).high, ring: 0.9, rests: 0.5 } ) ) }, 'stage wall' ) ] } ) );
	let y = stage.high;
	storeys.forEach( ( { order, high: h, pedestal }, level ) => {

		const d = columnFor( order, h - pedestal ), stand = ( x0: number, x1: number, z: number, n: number, more: Partial<Parameters<typeof fronted>[ 1 ]> ) => fronted( [ flat( [ x0, z ], [ x1, z ] ) ], { order, high: h, foot: y, pedestal, bay: ( x1 - x0 ) / n, thick: 1.4, of: 'stage front', d, ...more } );
		const niche = ( wide: number, high: number, every?: readonly boolean[] ) => ( { wide, high, foot: pedestal + 0.25, ring: 0.3, every } );
		for ( const [ x0, x1 ] of [ [ - w / 2 + 0.6, - 0.38 * w ], [ - 0.22 * w, - 0.08 * w ], [ 0.08 * w, 0.22 * w ], [ 0.38 * w, w / 2 - 0.6 ] ] ) all.push( stand( x0, x1, zw - 0.5, 3, { sunk: - 0.35, opens: niche( 1.15, 0.52 * ( h - pedestal ), [ false, true, false ] ) } ) );
		doors.forEach( ( x, k ) => {

			const opens = level ? king( k ) && level === 1 ? { ...niche( 3.2, 0.7 * ( h - pedestal ) ), ring: 0.5 } : niche( 1.6, 0.6 * ( h - pedestal ), [ false, true, false ] ) : { ...door( k ), rise: 0, ring: 0.6 };
			all.push( stand( x - 0.08 * w, x + 0.08 * w, zw - 1.75, level && ! ( king( k ) && level === 1 ) ? 3 : 1, { ends: [ false, false ], thick: 0.7, opens } ) );
			if ( ! level ) all.push( porch( order, [ x, zw - 1.8 ], { d: king( k ) ? 0.72 : 0.54, wide: door( k ).wide + 2.1, out: king( k ) ? 2.5 : 2, foot: y, slope: 0.42 } ) );

		} );
		y += h;

	} );
	// ---- the two houses beside the stage, a sloping roof of boards over it
	for ( const e of [ - 1, 1 ] ) all.push( carried( { on: box( ( wall.wide - w ) / 2, stage.deep + 1.4, [ e * ( wall.wide + w ) / 4, ( zs + zw ) / 2 - 0.9 ] ), of: 'stage wall', thick: 1.2, storeys: [ { high: wall.high - 6, opens: [ [ { as: 'bare', at: [ ( wall.wide - w ) / 4 ], wide: 3, high: 4.2, arch: 'arc', ring: 0.6 }, { as: 'bare', at: evenly( 3, ( wall.wide - w ) / 2, 4 ), wide: 1.4, foot: 11, high: 2.2, arch: 'arc', ring: 0.4 } ], [ ...e < 0 ? [ { as: 'bare', at: ( stage.deep + 1.4 ) / 2, wide: 2.6, foot: stage.high, high: 4, ring: 0.6 } ] : [] ], undefined, [ ...e > 0 ? [ { as: 'bare', at: ( stage.deep + 1.4 ) / 2, wide: 2.6, foot: stage.high, high: 4, ring: 0.6 } ] : [] ] ] } ] } ) );
	return together( ...all );

}

export interface Tier { spans: readonly number[]; piers: number; high: number; thick: number; ring: number; /** how far left of the middle the first pier begins */ from: number }
/** Water over a valley: tiers of arches, the piers of one over those of the other, and on the uppermost the channel under its slabs. `ground`: how high the slope of the valley stands at a place. */
export function aqueduct( tiers: readonly Tier[], { channel, ground = () => 0, waters }: { channel: { high: number; wide: number }; ground?: ( x: number ) => number; /** the wedges before the piers of the lowest tier that part the river: how high, how far out */ waters?: { high: number; out: number } } ): Skeleton {

	const walls: Wall[] = [], bosses: Skeleton[ 'corbels' ][ number ][ 'places' ][ number ][] = [], out = bones();
	let foot = 0, under: readonly [ number, number ] = [ 0, 0 ];
	for ( const { spans, piers, high, thick, ring, from } of tiers ) {

		const n = spans.length, long = spans.reduce( ( a, b ) => a + b, 0 ) + ( n + 1 ) * piers, holes: Hole[] = [];
		let s = piers;
		for ( const span of spans ) { holes.push( { at: s + span / 2, wide: span, foot: 0, head: Math.max( 0.2, high - 1.2 - ring - span / 2 ), rise: span / 2, ring, arch: 'arc' } ); s += span + piers; }
		walls.push( walledAs( { from: [ from, foot, 0 ], to: [ from + long, foot, 0 ], thick, head: head( high ), holes }, 'arches' ) );
		// ( a pier whose foot hangs over the slope goes down to it; blocks that were left standing out for the scaffold )
		let x = from + piers / 2;
		for ( let k = 0; k <= n; k ++ ) { const low = x > under[ 0 ] && x < under[ 1 ] ? foot : Math.min( foot, ground( x ) ); if ( low < foot - 0.05 ) walls.push( walledAs( { from: [ x - piers / 2, low, 0 ], to: [ x + piers / 2, low, 0 ], thick: thick + 0.4, head: head( foot - low ) }, 'arches' ) ); if ( piers > 3 ) for ( let y = foot + 1.6; y < foot + high - 4; y += 3.3 ) for ( const e of [ - 1, 1 ] ) for ( const q of [ - 1, 1 ] ) if ( y > ground( x ) + 1 ) bosses.push( { at: [ x + q * 0.3 * piers, y, e * thick / 2 ], along: [ e, 0, 0 ], out: [ 0, 0, e ], further: 1 } ); x += piers + ( spans[ k ] ?? 0 ); }
		const course = ( y: number, by: number, h: number ): Wall => walledAs( { from: [ from - by, y, 0 ], to: [ from + long + by, y, 0 ], thick: thick + 2 * by, head: head( h ) }, 'course' );
		walls.push( course( foot + high, 0.25, 0.4 ) );
		if ( waters && ! foot ) {

			let c = from + piers / 2;
			for ( let k = 0; k <= n; k ++ ) {

				// ( each course of its head a little further back, up to the face of the pier )
				if ( k && k < n ) for ( let j = 0; j < 5; j ++ ) { const y = j ? waters.high + ( j - 1 ) * 0.5 : 0, q = 1 - 0.22 * j, w = piers / 2, tip = thick / 2 + waters.out * q; walls.push( ...shifted( [ flat( [ c - w, thick / 2 - 0.1 ], [ c, tip ], 0.02, y ), flat( [ c, tip ], [ c + w, thick / 2 - 0.1 ], 0.02, y ) ], - 0.01, 0.8, - 1 ).map( ( r ) => walledAs( { ...r, head: head( j ? 0.5 : waters.high ) }, 'arches' ) ) ); }
				c += piers + ( spans[ k ] ?? 0 );

			}

		}
		foot += high + 0.4;
		under = [ from, from + long ];

	}
	out.corbels.push( { of: 'boss', size: 1, places: bosses } );
	const last = tiers[ tiers.length - 1 ], long = last.spans.reduce( ( a, b ) => a + b, 0 ) + ( last.spans.length + 1 ) * last.piers, leaf = ( last.thick - channel.wide ) / 2;
	for ( const e of [ - 1, 1 ] ) { const z = e * ( channel.wide + leaf ) / 2; walls.push( walledAs( e > 0 ? { from: [ last.from, foot, z ], to: [ last.from + long, foot, z ], thick: leaf, head: head( channel.high ) } : { from: [ last.from + long, foot, z ], to: [ last.from, foot, z ], thick: leaf, head: head( channel.high ) }, 'channel' ) ); }
	walls.push( walledAs( { from: [ last.from, foot + channel.high, 0 ], to: [ last.from + long, foot + channel.high, 0 ], thick: last.thick + 0.5, head: head( 0.38 ) }, 'course' ) );
	out.walls.push( ...walls );
	return out;

}

/** The beam over columns that stand free before the two long sides of a block: it runs round the block and comes out over each of them. `xs`: where they stand, from the middle; `far`: how far before the wall. */
function brokenOut( order: Order, [ wide, deep ]: readonly [ number, number ], top: number, xs: readonly number[], far: number, d: number ): Skeleton {

	const half = order.face * d, into = half - 0.06 * d, ring = [ 1, - 1 ].flatMap( ( e ): Corner[] => {

		const near = e * ( deep / 2 - into ), out = e * ( deep / 2 + far ), end = wide / 2 - into;
		return [ [ - e * end, near ], ...[ ...xs ].sort( ( a, b ) => e * ( a - b ) ).flatMap( ( x ): Corner[] => [ [ x - e * half, near ], [ x - e * half, out ], [ x + e * half, out ], [ x + e * half, near ] ] ), [ e * end, near ] ];

	} );
	return bones( entablature( order, ring.map( ( p, i ) => flat( p, ring[ ( i + 1 ) % ring.length ], 2 * half, top ) ), d ) );

}
export interface Triumph { wide: number; deep: number; high: number; order: Order; d: number; pedestal: number; /** where columns stand, from the middle; how far before the wall */ columns: readonly number[]; far: number; passages: ReadonlyArray<{ at: number; wide: number; high: number }>; attic: number }
/** An arch over a road, with one way through it or three: columns on pedestals before it, a high plain storey for what is written on it. The figures over the columns are plain blocks. */
export function triumphalArch( { wide, deep, high, order, d, pedestal, columns, far, passages, attic }: Triumph ): Skeleton {

	const sizes = sizesOf( order, d ), top = pedestal + sizes.column, body = top + sizes.entablature, W = wide / 2, holes = passages.map( ( { at, wide: w, high: h } ): Hole => ( { at: at + W, wide: w, foot: 0, head: h - w / 2, rise: w / 2, ring: 0.16 * w + 0.15, arch: 'arc' } ) ), core = walledAs( { from: [ - W, 0, 0 ], to: [ W, 0, 0 ], thick: deep, head: head( body - 0.05 ), holes }, 'pier' ), all: Skeleton[] = [ bones( { walls: [ core ] } ) ];
	for ( const e of [ 1, - 1 ] ) {

		const z = e * deep / 2, xs = columns.map( ( x ) => e * x ).sort( ( a, b ) => e * ( a - b ) );
		all.push( bones( { posts: xs.flatMap( ( x ) => { const p = ( y: number, o: number ): Vec => [ x, y, z + e * o ]; return [ { of: 'pedestal', foot: p( 0, far ), head: p( pedestal, far ), radius: 0.72 * d, corner: false, way: [ 1, 0, 0 ] as Vec, wide: [ 0.74 * d, 0.74 * d ] as const }, { of: order.name, foot: p( pedestal, far ), head: p( top, far ), radius: d / 2, corner: false, way: [ 1, 0, 0 ] as Vec }, { of: order.name, foot: p( pedestal, - 0.02 ), head: p( top, - 0.02 ), radius: d / 2, corner: false, way: [ 1, 0, 0 ] as Vec, wide: [ d / 2, 0.16 * d ] as const }, { of: 'figure', foot: p( body + 0.4, far - 0.25 ), head: p( body + attic - 1, far - 0.25 ), radius: 0.36 * d + 0.12, corner: false, way: [ 1, 0, 0 ] as Vec, wide: [ 0.36 * d + 0.1, 0.36 * d ] as const } ]; } ) } ) );

	}
	all.push( brokenOut( order, [ wide, deep ], top, columns, far, d ) );
	// ---- a string round every pier where an arch springs, a scroll at the crown of the largest, two framed rounds over each of the others, a smooth slab between the figures
	const edges = [ - W, ...[ ...passages ].sort( ( a, b ) => a.at - b.at ).flatMap( ( p ) => [ p.at - p.wide / 2, p.at + p.wide / 2 ] ), W ], main = passages.reduce( ( a, p ) => p.high > a.high ? p : a ), faces = [ 1, - 1 ];
	for ( let k = 0; k < edges.length; k += 2 ) { const ring = moveOut( box( edges[ k + 1 ] - edges[ k ], deep, [ ( edges[ k ] + edges[ k + 1 ] ) / 2, 0 ] ), () => - 0.5 ), beside = new Set( passages.filter( ( p ) => [ edges[ k ], edges[ k + 1 ] ].some( ( x ) => Math.abs( Math.abs( x - p.at ) - p.wide / 2 ) < 0.01 ) ).map( ( p ) => p.high - p.wide / 2 ) ); for ( const y of beside ) all.push( bones( { bands: [ { of: 'string', on: ring.map( ( p, i ) => flat( p, ring[ ( i + 1 ) % 4 ], 1, 0 ) ), at: y - 0.3, size: 1.9 } ] } ) ); }
	all.push( bones( { corbels: [ { of: 'console', size: 1.9, places: faces.map( ( e ) => ( { at: [ main.at, main.high - 0.1, e * deep / 2 ], along: [ e, 0, 0 ], out: [ 0, 0, e ], further: 1 } ) ) }, { of: 'roundel', size: 2.2, places: passages.filter( ( p ) => p !== main ).flatMap( ( p ) => faces.flatMap( ( e ) => [ - 1, 1 ].map( ( q ) => ( { at: [ p.at + q * 1.32, p.high + 2.05, e * deep / 2 ] as Vec, along: [ e, 0, 0 ] as Vec, out: [ 0, 0, e ] as Vec, further: 1 } ) ) ) ) } ] } ) );
	const inner = columns.filter( ( x ) => Math.abs( x - main.at ) < main.wide ), wideSlab = Math.max( ...inner ) - Math.min( ...inner ) - 1.6;
	for ( const e of faces ) all.push( bones( { walls: [ walledAs( { from: [ main.at - e * wideSlab / 2, body + 1, e * ( deep / 2 - 0.35 ) ], to: [ main.at + e * wideSlab / 2, body + 1, e * ( deep / 2 - 0.35 ) ], thick: 0.24, head: head( attic - 2.3 ) }, 'panel', 'free' ) ] } ) );
	const upper = moveOut( box( wide, deep ), () => - 0.35 ), on = carried( { on: upper, of: 'attic', thick: 1.2, storeys: [ { high: high - body, bands: [ { of: 'podium base', at: 0, size: 0.8 }, { of: `${ order.name } cornice`, at: high - body - 0.95 * 0.8, size: 0.8 } ] } ] }, body );
	all.push( on, bones( { floors: [ { as: 'floor', of: 'roof', corners: upper, holes: [], top: high, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) );
	return together( ...all );

}

/** A great hall under groined vaults with three bays under barrels beside it, all of them coffered. `front`: whether the bays on the near side are there too: without them one sees into it; `over`: whether the great room itself is there, or only the bays beside it, as when its vaults have come down. */
export function vaultedHall( { bay = 26.6, nave = 25, aisle = 16, wall = 4.2, spring = 23, crown = 36, side = { spring: 13.2, rise: 11.2 }, order = ORDERS.corinthian, column = 14.5, front = false, over = true }: { bay?: number; nave?: number; aisle?: number; wall?: number; spring?: number; crown?: number; side?: { spring: number; rise: number }; order?: Order; column?: number; front?: boolean; over?: boolean } = {} ): Skeleton {

	const n = 3, X = n * bay / 2, zN = nave / 2, zA = zN + aisle, all: Skeleton[] = [], span = bay - wall;
	for ( const e of front ? [ - 1, 1 ] : [ - 1 ] ) {

		// ( the walls between the bays carry the barrels; the one behind has two rows of windows )
		for ( let k = 0; k <= n; k ++ ) all.push( bones( { walls: [ walledAs( { from: [ - X + k * bay, 0, e * zA ], to: [ - X + k * bay, 0, e * zN ], thick: wall, head: head( k && k < n ? side.spring + side.rise + 2.4 : side.spring + side.rise + 2.4 ), holes: k && k < n ? [ { at: aisle * 0.45, wide: 5.2, foot: 0, head: 6, rise: 2.6, ring: 0.7, arch: 'arc' } ] : [] }, 'hall' ) ] } ) );
		const rows: Hole[] = Array.from( { length: n }, ( _, k ) => [ - 7, 0, 7 ].flatMap( ( x ): Hole[] => [ { at: wall / 2 + ( k + 0.5 ) * bay + x, wide: 5, foot: 2.6, head: 7.6, rise: 2.5, ring: 0.7, arch: 'arc' }, { at: wall / 2 + ( k + 0.5 ) * bay + x, wide: 5, foot: 12, head: 16 - Math.abs( x ) * 0.12, rise: 2.5, ring: 0.7, arch: 'arc' } ] ) ).flat();
		all.push( bones( { walls: [ walledAs( { from: [ - X - wall / 2, 0, e * ( zA + 0.9 ) ], to: [ X + wall / 2, 0, e * ( zA + 0.9 ) ], thick: 1.8, head: head( side.spring + side.rise + 2.4 ), holes: rows }, 'hall' ) ] } ) );
		for ( let k = 0; k < n; k ++ ) { const x = - X + ( k + 0.5 ) * bay, x0 = x - span / 2, x1 = x + span / 2, z0 = Math.min( e * zN, e * zA ), z1 = Math.max( e * zN, e * zA ); all.push( bones( { vaults: [ { as: 'barrel', of: 'coffered', corners: [ [ x0, z0 ], [ x0, z1 ], [ x1, z1 ], [ x1, z0 ] ], spring: side.spring, rise: side.rise, thick: 1.4 } ], walls: [ walledAs( { from: [ x0 - 0.5, side.spring, e * ( zN + 0.9 ) ], to: [ x1 + 0.5, side.spring, e * ( zN + 0.9 ) ], thick: 1.8, head: head( side.rise + 2.4 ), holes: [ { at: span / 2 + 0.5, wide: span, foot: 0, head: 0, rise: side.rise, ring: 1.1, arch: 'arc' } ] }, 'hall' ) ] } ) ); }
		all.push( bones( { floors: [ { as: 'floor', of: 'roof', corners: [ [ - X - wall / 2, Math.max( e * zN, e * zA ) ], [ X + wall / 2, Math.max( e * zN, e * zA ) ], [ X + wall / 2, Math.min( e * zN, e * zA ) ], [ - X - wall / 2, Math.min( e * zN, e * zA ) ] ], holes: [], top: side.spring + side.rise + 2.5, thick: 0.4, way: [ 0, 0, 1 ] } ] } ) );

	}
	// ---- the nave: a column before each pier carries a block of beam, and from there the great vault springs
	const d = column / order.column;
	for ( let k = 0; k <= n; k ++ ) for ( const e of front ? [ - 1, 1 ] : [ - 1 ] ) { const x = - X + k * bay, z = e * ( zN - 0.75 * d ); all.push( bones( { posts: [ { of: order.name, foot: [ x, 0, z ], head: [ x, column, z ], radius: d / 2, corner: false, way: [ 1, 0, 0 ] } ], walls: [ walledAs( { from: [ x - 2.1, 0, e * ( zN - 0.4 ) ], to: [ x + 2.1, 0, e * ( zN - 0.4 ) ], thick: 0.8, head: head( spring + 0.5 ) }, 'hall' ) ] } ), bones( entablature( order, ( [ [ [ x - 0.47 * d, e * zN ], [ x - 0.47 * d, z ] ], [ [ x - 0.47 * d, z ], [ x + 0.47 * d, z ] ], [ [ x + 0.47 * d, z ], [ x + 0.47 * d, e * zN ] ] ] as Array<[ Corner, Corner ]> ).map( ( [ a, b ] ) => e < 0 ? flat( a, b, 1, column ) : flat( b, a, 1, column ) ), d ) ) ); }
	const paved = bones( { floors: [ { as: 'floor', of: 'marble floor', corners: box( 2 * X + wall, 2 * zA ), holes: [], top: 0, thick: 0.3, way: [ 1, 0, 0 ] } ] } );
	if ( ! over ) return together( ...all, paved );
	for ( let k = 0; k < n; k ++ ) { const x0 = - X + k * bay, x1 = x0 + bay; all.push( bones( { vaults: [ { as: 'groin', corners: [ [ x0, - zN ], [ x0, zN ], [ x1, zN ], [ x1, - zN ] ], spring, rise: crown - spring, thick: 1.6 } ] } ) ); }
	const lunette = ( z: number ): Wall => walledAs( { from: [ - X, spring, z ], to: [ X, spring, z ], thick: 1.6, head: head( crown - spring + 2.4 ), holes: Array.from( { length: n }, ( _, k ): Hole => ( { at: ( k + 0.5 ) * bay, wide: bay - 3.4, foot: 0, head: 0, rise: crown - spring - 1.2, ring: 1.2, arch: 'arc' } ) ) }, 'hall' );
	all.push( bones( { walls: [ lunette( - zN - 0.8 ), ...[ - 1, 1 ].map( ( e ) => walledAs( e > 0 ? { from: [ X + 1, 0, zN ], to: [ X + 1, 0, - zN ], thick: 2, head: head( crown + 2.4 ), holes: [ - 7, 0, 7 ].flatMap( ( z ): Hole[] => [ { at: zN + z, wide: 3.6, foot: 0, head: 6, rise: 1.8, ring: 0.6, arch: 'arc' }, { at: zN + z, wide: 3.6, foot: 24, head: 28, rise: 1.8, ring: 0.6, arch: 'arc' } ] ) } : { from: [ - X - 1, 0, - zN ], to: [ - X - 1, 0, zN ], thick: 2, head: head( crown + 2.4 ), holes: [ - 7, 0, 7 ].flatMap( ( z ): Hole[] => [ { at: zN + z, wide: 3.6, foot: 24, head: 28, rise: 1.8, ring: 0.6, arch: 'arc' } ] ) }, 'hall' ) ) ], floors: [ { as: 'floor', of: 'roof', corners: box( 2 * X + 4, nave + 3.2 ), holes: [], top: crown + 2.4, thick: 0.6, way: [ 0, 0, 1 ] } ] } ) );
	return together( ...all, paved );

}

export interface Gate { tower: { wide: number; out: number; straight: number }; between: number; court: number; storeys: ReadonlyArray<number>; order: Order; bay: number; ways: { wide: number; high: number; apart: number }; opens: { wide: number; high: number; foot: number }; thick: number; wall?: { long: number; high: number; thick: number } }
/** A town's gate: two towers whose fronts are half round, two ways through between them, a court behind and the same again to the town; above the ground storey an open arch in every bay between half columns. The town's wall goes on to both sides. */
export function townGate( { tower, between, court, storeys, order, bay, ways, opens, thick, wall }: Gate ): Skeleton {

	const all: Skeleton[] = [], R = tower.wide / 2, X = between / 2 + R, zf = 0, zb = - tower.straight, W = X + R;
	let foot = 0;
	storeys.forEach( ( high, k ) => {

		const high0 = k < storeys.length - 1, out = - 0.12 * k, r = R + out;
		/** a tower's own outline, all but its back: up the far side, round the front, a straight piece to each bay so that its arch is one, back on the near one */
		const m = Math.max( 4, Math.round( Math.PI * r / bay ) ), shell = ( x: number, near: number ): Stretch[] => { const line: Corner[] = [ [ x - r, zb ], ...Array.from( { length: m + 1 }, ( _, q ): Corner => [ x - r * Math.cos( Math.PI * q / m ), zf + r * Math.sin( Math.PI * q / m ) ] ), [ x + r, near ] ]; return line.slice( 1 ).map( ( q, i ) => flat( line[ i ], q, 1, foot ) ); };
		/** what lies on the columns runs round in one curve */
		const d = columnFor( order, high ), beam = ( x: number, y: number ): Skeleton => { const half = 2 * order.face * d, level: Stretch[ 'head' ] = [ [ 0, 1 ], [ 99999, 1 ] ]; return bones( entablature( order, [ flat( [ x - r, zb ], [ x - r, zf ], half, y ), roundRun( [ x, zf ], r, { thick: half, head: level }, { foot: y, from: Math.PI, turn: - Math.PI } ), flat( [ x + r, zf ], [ x + r, zb ], half, y ) ], d ) ); };
		const plan = { order, high, foot, bay, thick, sunk: 0.45, of: 'gate', opens: k ? { wide: opens.wide, high: opens.high, foot: opens.foot, ring: 0.5 } : undefined };
		for ( const e of [ - 1, 1 ] ) all.push( fronted( shell( e * X, zb ), { ...plan, parts: [] } ), beam( e * X, foot + d * order.column ) );
		// ---- between the towers, in front and toward the town
		if ( high0 ) for ( const [ z, s ] of [ [ - 2.4, 1 ], [ - 2.4 - court, - 1 ] ] ) { const one = fronted( [ flat( [ - s * between / 2, z ], [ s * between / 2, z ], 1, foot ) ], { ...plan, bay: k ? bay : between / 2, opens: k ? plan.opens : undefined, ends: [ false, false ] } ); if ( ! k ) one.walls = one.walls.map( ( w ) => ( { ...w, holes: [ - 1, 1 ].map( ( e ): Hole => ( { at: longOf( w ) / 2 + e * ways.apart / 2, wide: ways.wide, foot: 0, head: ways.high - ways.wide / 2, rise: ways.wide / 2, ring: 0.8, arch: 'arc' } ) ) } ) ); all.push( one ); }
		// ---- the backs of the towers, floors
		for ( const e of [ - 1, 1 ] ) all.push( fronted( [ flat( [ e * X + r, zb ], [ e * X - r, zb ], 1, foot ) ], { ...plan, ends: [ false, true ] } ), bones( { floors: [ { as: 'floor', of: 'gallery', corners: [ [ e * X - r + 0.5, zf ], ...Array.from( { length: 11 }, ( _, q ): Corner => { const a = Math.PI * ( q + 1 ) / 12; return [ e * X - ( r - 0.5 ) * Math.cos( a ), zf + ( r - 0.5 ) * Math.sin( a ) ]; } ), [ e * X + r - 0.5, zf ], [ e * X + r - 0.5, zb + 0.5 ], [ e * X - r + 0.5, zb + 0.5 ] ], holes: [], top: foot + high, thick: 0.4, way: [ 1, 0, 0 ] } ] } ) );
		foot += high;

	} );
	const low = storeys.slice( 0, - 1 ).reduce( ( a, b ) => a + b, 0 );
	for ( const z of [ - 2.4 - thick / 2, - 2.4 - court + thick / 2 ] ) all.push( bones( { floors: [ { as: 'floor', of: 'roof', corners: box( between, thick + 1.6, [ 0, z ] ), holes: [], top: low, thick: 0.5, way: [ 0, 0, 1 ] } ] } ) );
	if ( wall ) for ( const e of [ - 1, 1 ] ) { const [ a, b ] = [ e * W, e * ( W + wall.long ) ], z = - 5, line = e < 0 ? flat( [ b, z ], [ a, z ], wall.thick ) : flat( [ a, z ], [ b, z ], wall.thick ); all.push( bones( { walls: [ walledAs( { ...line, head: head( wall.high ) }, 'town wall' ), ...Array.from( { length: Math.floor( wall.long / 2.4 ) }, ( _, k ) => { const x = Math.min( a, b ) + 0.6 + k * 2.4; return walledAs( { from: [ x, wall.high, z + wall.thick / 2 - 0.35 ], to: [ x + 1.3, wall.high, z + wall.thick / 2 - 0.35 ], thick: 0.7, head: head( 1.5 ) }, 'town wall', 'free' ); } ) ], floors: [ { as: 'floor', of: 'roof', corners: box( wall.long, wall.thick, [ ( a + b ) / 2, z ] ), holes: [], top: wall.high + 0.05, thick: 0.2, way: [ 1, 0, 0 ] } ] } ) ); }
	return together( ...all );

}
